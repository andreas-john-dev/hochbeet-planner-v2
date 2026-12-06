import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSISTANT_BLOCKED_MESSAGES } from '@hochbeet/contracts';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { AssistantStack } from '../lib/assistant/AssistantStack';
import { createApp, env, stage, synthAndCollectNagViolations } from './helpers';

const ssmParam = (name: string) => ({
  Ref: Match.stringLikeRegexp(`^SsmParameterValue${name.replaceAll('/', '').replaceAll('-', '')}`),
});

/** Stand-in for the built agent (agents/bed-assistant/dist). */
function fakeAgentCode() {
  const dir = mkdtempSync(join(tmpdir(), 'agent-'));
  writeFileSync(join(dir, 'main.py'), 'print("agent")\n');
  return dir;
}

const QUOTA_ACTIONS = ['dynamodb:UpdateItem', 'dynamodb:Query', 'dynamodb:DeleteItem'];
describe('AssistantStack', () => {
  let template: Template;
  let nagViolations: string[];

  beforeAll(() => {
    const { app, outdir } = createApp();
    const stack = new AssistantStack(app, 'Prod-Assistant', {
      env,
      stage,
      agentCodePath: fakeAgentCode(),
    });
    nagViolations = synthAndCollectNagViolations(app, outdir);
    template = Template.fromStack(stack);
  });

  it('runs the Python agent as code deployment on Python 3.13', () => {
    template.hasResourceProperties('AWS::BedrockAgentCore::Runtime', {
      AgentRuntimeName: 'prod_bed_assistant',
      AgentRuntimeArtifact: {
        CodeConfiguration: Match.objectLike({ EntryPoint: ['main.py'], Runtime: 'PYTHON_3_13' }),
      },
      EnvironmentVariables: {
        MODEL_ID: stage.assistant.modelId,
        QUOTA_TABLE: ssmParam('hochbeet/prod/assistant/quota-table-name'),
        DAILY_LIMIT: '20',
        MAX_TOKENS: '1024',
        MAX_INPUT_CHARS: '2000',
        ALLOWED_GROUPS: 'ai-testers,admins',
        GATEWAY_URL: { 'Fn::GetAtt': [Match.stringLikeRegexp('^Gateway'), 'GatewayUrl'] },
        MAX_TOOL_CALLS: '6',
        SUGGESTION_ROUNDS: '2',
        MEMORY_ID: ssmParam('hochbeet/prod/assistant/memory-id'),
        HISTORY_MESSAGES: '20',
        GUARDRAIL_ID: { 'Fn::GetAtt': [Match.stringLikeRegexp('^Guardrail'), 'GuardrailId'] },
        GUARDRAIL_VERSION: {
          'Fn::GetAtt': [Match.stringLikeRegexp('^GuardrailVersion'), 'Version'],
        },
        TRACING: 'true',
        SERVICE_NAME: 'prod_bed_assistant',
      },
    });
  });

  it('may read, write and delete events and records of exactly the one memory', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          {
            Effect: 'Allow',
            Action: [
              'bedrock-agentcore:CreateEvent',
              'bedrock-agentcore:GetEvent',
              'bedrock-agentcore:ListEvents',
              'bedrock-agentcore:DeleteEvent',
              'bedrock-agentcore:ListSessions',
              'bedrock-agentcore:RetrieveMemoryRecords',
              'bedrock-agentcore:ListMemoryRecords',
              'bedrock-agentcore:BatchDeleteMemoryRecords',
            ],
            Resource: {
              'Fn::Join': [
                '',
                [
                  'arn:',
                  { Ref: 'AWS::Partition' },
                  ':bedrock-agentcore:eu-central-1:123456789012:memory/',
                  ssmParam('hochbeet/prod/assistant/memory-id'),
                ],
              ],
            },
          },
        ]),
      },
    });
    // Never the memory's control plane (creating, changing or deleting the memory itself).
    const actions = Object.values(template.findResources('AWS::IAM::Policy')).flatMap((p) =>
      (
        p as { Properties: { PolicyDocument: { Statement: { Action: string | string[] }[] } } }
      ).Properties.PolicyDocument.Statement.flatMap((st) => st.Action),
    );
    expect(actions.filter((a) => /Memory$|MemoryStrateg/.test(a))).toEqual([]);
  });

  it('only lets ID tokens of the app client and the allowed groups through', () => {
    template.hasResourceProperties('AWS::BedrockAgentCore::Runtime', {
      AuthorizerConfiguration: {
        CustomJWTAuthorizer: {
          DiscoveryUrl: {
            'Fn::Join': [
              '',
              [
                'https://cognito-idp.eu-central-1.amazonaws.com/',
                ssmParam('hochbeet/prod/shared/user-pool-id'),
                '/.well-known/openid-configuration',
              ],
            ],
          },
          AllowedAudience: [ssmParam('hochbeet/prod/shared/user-pool-client-id')],
          CustomClaims: [
            {
              InboundTokenClaimName: 'cognito:groups',
              InboundTokenClaimValueType: 'STRING_ARRAY',
              AuthorizingClaimMatchValue: {
                ClaimMatchOperator: 'CONTAINS_ANY',
                ClaimMatchValue: { MatchValueStringList: ['ai-testers', 'admins'] },
              },
            },
          ],
        },
      },
      // The agent reads the caller from the verified token.
      RequestHeaderConfiguration: { RequestHeaderAllowlist: ['Authorization'] },
    });
  });

  it('lets the runtime call exactly the configured model and count questions', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'],
            Resource: [
              {
                'Fn::Join': [
                  '',
                  [
                    'arn:',
                    { Ref: 'AWS::Partition' },
                    `:bedrock:eu-central-1:123456789012:inference-profile/${stage.assistant.modelId}`,
                  ],
                ],
              },
              {
                'Fn::Join': [
                  '',
                  [
                    'arn:',
                    { Ref: 'AWS::Partition' },
                    `:bedrock:*::foundation-model/${stage.assistant.foundationModelId}`,
                  ],
                ],
              },
            ],
          }),
          Match.objectLike({ Action: QUOTA_ACTIONS }),
        ]),
      },
    });
    // No broad model access and no Marketplace rights: the model is subscribed once by hand.
    const actions = Object.values(template.findResources('AWS::IAM::Policy')).flatMap((p) =>
      (
        p as { Properties: { PolicyDocument: { Statement: { Action: string | string[] }[] } } }
      ).Properties.PolicyDocument.Statement.flatMap((st) => st.Action),
    );
    expect(actions.filter((a) => a.startsWith('bedrock:'))).toEqual([
      'bedrock:InvokeModel',
      'bedrock:InvokeModelWithResponseStream',
      'bedrock:ApplyGuardrail',
    ]);
    expect(actions.some((a) => a.startsWith('aws-marketplace:'))).toBe(false);
  });

  it('lets the runtime count, read and delete quota counters, nothing more', () => {
    // Counting a question (UpdateItem) and deleting an account's counters (Query, DeleteItem, T-84).
    const statements = Object.values(template.findResources('AWS::IAM::Policy')).flatMap((p) =>
      (
        p as { Properties: { PolicyDocument: { Statement: { Action: string | string[] }[] } } }
      ).Properties.PolicyDocument.Statement.flatMap((st) => st.Action),
    );
    expect(statements.filter((a) => a.startsWith('dynamodb:'))).toEqual(QUOTA_ACTIONS);
  });

  it('puts a German guardrail against prompt attacks and off-topic questions in front', () => {
    template.resourceCountIs('AWS::Bedrock::Guardrail', 1);
    template.hasResourceProperties('AWS::Bedrock::Guardrail', {
      Name: 'prod-bed-assistant',
      BlockedInputMessaging: ASSISTANT_BLOCKED_MESSAGES.de.input,
      BlockedOutputsMessaging: ASSISTANT_BLOCKED_MESSAGES.de.output,
      ContentPolicyConfig: {
        FiltersConfig: Match.arrayWith([
          { Type: 'PROMPT_ATTACK', InputStrength: 'HIGH', OutputStrength: 'NONE' },
        ]),
        ContentFiltersTierConfig: { TierName: 'STANDARD' },
      },
      TopicPolicyConfig: {
        TopicsConfig: Match.arrayWith([
          Match.objectLike({
            Name: 'Programmierung und IT',
            Type: 'DENY',
            Examples: Match.arrayWith(['Schreib mir ein Python-Skript, das Dateien sortiert.']),
          }),
        ]),
        TopicsTierConfig: { TierName: 'STANDARD' },
      },
      // The Standard tier (needed for German) runs through the EU guardrail profile.
      CrossRegionConfig: {
        GuardrailProfileArn: {
          'Fn::Join': [
            '',
            [
              'arn:',
              { Ref: 'AWS::Partition' },
              ':bedrock:eu-central-1:123456789012:guardrail-profile/eu.guardrail.v1:0',
            ],
          ],
        },
      },
    });
    const [guardrail] = Object.values(template.findResources('AWS::Bedrock::Guardrail')) as {
      Properties: {
        TopicPolicyConfig: {
          TopicsConfig: { Name: string; Definition: string; Examples: string[] }[];
        };
      };
    }[];
    const topics = guardrail?.Properties.TopicPolicyConfig.TopicsConfig ?? [];
    expect(topics.length).toBeGreaterThanOrEqual(4);
    // Bedrock's limits: names without umlauts, short definitions, at most five examples of at
    // most 100 characters.
    for (const topic of topics) {
      // Knowledge questions and homework as topics blocked plain gardening questions in prod.
      expect(`${topic.Name} ${topic.Definition}`).not.toMatch(/wissen|hausaufgabe|schule/i);
      // Films, series, music and sport blocked "Was passt gut zu Chilis?" in prod (T-81).
      expect(`${topic.Name} ${topic.Definition} ${topic.Examples.join(' ')}`).not.toMatch(
        /serie|film|musik|promi|sport|empfiehl/i,
      );
      expect(topic.Name).toMatch(/^[0-9a-zA-Z-_ !?.]{1,100}$/);
      expect(topic.Definition.length).toBeLessThanOrEqual(200);
      expect(topic.Examples.length).toBeLessThanOrEqual(5);
      expect(topic.Examples.every((e) => e.length <= 100)).toBe(true);
    }
    // A fixed version, published anew when the policies change.
    template.hasResourceProperties('AWS::Bedrock::GuardrailVersion', {
      GuardrailIdentifier: { 'Fn::GetAtt': [Match.stringLikeRegexp('^Guardrail'), 'GuardrailId'] },
      Description: Match.stringLikeRegexp('^Policies [0-9a-f]{12}$'),
    });
  });

  it('lets the runtime apply only this guardrail, in the regions of its profile', () => {
    const profile = (region: string) => ({
      'Fn::Join': [
        '',
        [
          'arn:',
          { Ref: 'AWS::Partition' },
          `:bedrock:${region}:123456789012:guardrail-profile/eu.guardrail.v1:0`,
        ],
      ],
    });
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          {
            Effect: 'Allow',
            Action: 'bedrock:ApplyGuardrail',
            Resource: [
              { 'Fn::GetAtt': [Match.stringLikeRegexp('^Guardrail'), 'GuardrailArn'] },
              ...stage.assistant.guardrailProfile.regions.map(profile),
            ],
          },
        ]),
      },
    });
  });

  it('writes usage logs and delivers traces to X-Ray', () => {
    template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/aws/vendedlogs/bedrock-agentcore/prod-bed-assistant-usage',
      RetentionInDays: 30,
    });
    template.hasResourceProperties('AWS::Logs::DeliverySource', { LogType: 'USAGE_LOGS' });
    template.hasResourceProperties('AWS::Logs::DeliverySource', { LogType: 'TRACES' });
    template.hasResourceProperties('AWS::Logs::DeliveryDestination', {
      DeliveryDestinationType: 'XRAY',
    });
    template.resourceCountIs('AWS::Logs::Delivery', 2);
    // Only the log delivery service may write segments, only for this runtime.
    const document = JSON.stringify(template.findResources('AWS::XRay::ResourcePolicy'));
    expect(document).toContain('xray:PutTraceSegments');
    expect(document).toContain('delivery.logs.amazonaws.com');
    expect(document).toMatch(/logs:LogGeneratingResourceArns.*Runtime[0-9A-F]+.*AgentRuntimeArn/);
  });

  it('keeps the runtime logs that AgentCore creates itself for 30 days', () => {
    const retentions = Object.values(template.findResources('Custom::LogRetention')) as {
      Properties: { RetentionInDays: number; LogGroupName: unknown };
    }[];
    expect(retentions).toHaveLength(1);
    const [retention] = retentions;
    expect(retention?.Properties.RetentionInDays).toBe(30);
    expect(JSON.stringify(retention?.Properties.LogGroupName)).toMatch(
      /\/aws\/bedrock-agentcore\/runtimes\/.*Runtime[0-9A-F]+.*AgentRuntimeId.*-DEFAULT/,
    );
  });

  it('publishes the gateway URL for the model comparison', () => {
    template.hasResourceProperties('AWS::SSM::Parameter', {
      Name: '/hochbeet/prod/assistant/gateway-url',
      Value: { 'Fn::GetAtt': [Match.stringLikeRegexp('^Gateway'), 'GatewayUrl'] },
    });
  });

  it('publishes the runtime ARN for the frontend and the smoke test', () => {
    template.hasResourceProperties('AWS::SSM::Parameter', {
      Name: '/hochbeet/prod/assistant/runtime-arn',
    });
    template.hasOutput('RuntimeArn', {});
  });

  it('offers the tools through an MCP gateway for the same ID tokens and groups', () => {
    template.hasResourceProperties('AWS::BedrockAgentCore::Gateway', {
      Name: 'prod-bed-assistant-tools',
      ProtocolType: 'MCP',
      // No semantic tool search: it would add embedding costs for four tools.
      ProtocolConfiguration: {
        Mcp: { SupportedVersions: ['2025-03-26', '2025-06-18'], SearchType: Match.absent() },
      },
      AuthorizerType: 'CUSTOM_JWT',
      AuthorizerConfiguration: {
        CustomJWTAuthorizer: Match.objectLike({
          AllowedAudience: [ssmParam('hochbeet/prod/shared/user-pool-client-id')],
          CustomClaims: [
            Match.objectLike({
              InboundTokenClaimName: 'cognito:groups',
              AuthorizingClaimMatchValue: {
                ClaimMatchOperator: 'CONTAINS_ANY',
                ClaimMatchValue: { MatchValueStringList: ['ai-testers', 'admins'] },
              },
            }),
          ],
        }),
      },
      // The interceptor needs the Authorization header to hand the token to the tools.
      InterceptorConfigurations: [
        {
          InterceptionPoints: ['REQUEST'],
          InputConfiguration: { PassRequestHeaders: true },
          Interceptor: {
            Lambda: { Arn: { 'Fn::GetAtt': [Match.stringLikeRegexp('^Interceptor'), 'Arn'] } },
          },
        },
      ],
    });
  });

  it('declares the read-only tools with German descriptions on one Lambda target', () => {
    template.resourceCountIs('AWS::BedrockAgentCore::GatewayTarget', 1);
    const [target] = Object.values(template.findResources('AWS::BedrockAgentCore::GatewayTarget'));
    const lambdaTarget = (
      target as {
        Properties: {
          Name: string;
          TargetConfiguration: {
            Mcp: {
              Lambda: {
                LambdaArn: unknown;
                ToolSchema: {
                  InlinePayload: {
                    Name: string;
                    Description: string;
                    InputSchema: { Required?: string[] };
                  }[];
                };
              };
            };
          };
        };
      }
    ).Properties;
    expect(lambdaTarget.Name).toBe('garden');
    const tools = lambdaTarget.TargetConfiguration.Mcp.Lambda.ToolSchema.InlinePayload;
    expect(tools.map((t) => t.Name)).toEqual([
      'list_beds',
      'get_bed',
      'find_plants',
      'list_sowings',
      'evaluate_bed',
    ]);
    expect(tools.find((t) => t.Name === 'get_bed')?.InputSchema.Required).toEqual(['bedId']);
    // evaluate_bed also checks planned plantings (suggestions) before they exist.
    expect(JSON.stringify(tools.find((t) => t.Name === 'evaluate_bed')?.InputSchema)).toContain(
      '"candidates":{"Description"',
    );
    for (const tool of tools) expect(tool.Description).toMatch(/[äöüß]|Beet/);
    // Nothing that writes: names only read, list, find or evaluate.
    expect(tools.every((t) => /^(list|get|find|evaluate)_/.test(t.Name))).toBe(true);
  });

  it('lets the tools read through the public API and nothing else in AWS', () => {
    template.hasResourceProperties('AWS::Lambda::Function', {
      Description: Match.stringLikeRegexp('Read-only tools'),
      Runtime: 'nodejs24.x',
      Architectures: ['arm64'],
      Environment: {
        Variables: Match.objectLike({ API_BASE_URL: `https://${stage.domain.name}` }),
      },
    });
    // The gateway may only invoke the tool and interceptor functions.
    const gatewayPolicy = Object.entries(template.findResources('AWS::IAM::Policy')).find(([id]) =>
      id.startsWith('GatewayServiceRole'),
    )?.[1] as { Properties: { PolicyDocument: { Statement: { Action: string }[] } } } | undefined;
    expect(gatewayPolicy?.Properties.PolicyDocument.Statement.map((s) => s.Action)).toEqual([
      'lambda:InvokeFunction',
      'lambda:InvokeFunction',
    ]);
    // The functions themselves get no policy beyond their logs (no table or model access).
    const functionPolicies = Object.keys(template.findResources('AWS::IAM::Policy')).filter((id) =>
      /^(Tools|Interceptor)/.test(id),
    );
    expect(functionPolicies).toEqual([]);
    template.hasOutput('GatewayUrl', {});
  });

  it('has no unacknowledged cdk-nag AwsSolutions findings', () => {
    expect(nagViolations).toEqual([]);
  });
});
