/**
 * The environment variables this module uses, shown on the `/environment` page.
 * Set `secret: true` for a value that must never be shown.
 */
const env = [
  {
    key: 'SLACK_BOT_TOKEN',
    description: 'Slack bot token used to read and send messages.',
    secret: true,
  },
  {
    key: 'SLACK_API_TOKEN',
    description: 'Slack API token, used when SLACK_BOT_TOKEN is not set.',
    secret: true,
  },
  {
    key: 'SLACK_SIGNING_SECRET',
    description: 'Secret used to verify requests from Slack.',
    secret: true,
  },
  {
    key: 'SLACK_TEAM_ID',
    description: 'Id of the Slack workspace.',
  },
  {
    key: 'SLACK_TEAM_NAME',
    description: 'Name of the Slack workspace.',
  },
  {
    key: 'SLACK_BOT_USER_ID',
    description: 'User id of the Slack bot.',
  },
  {
    key: 'REACTORY_SERVER',
    description: 'Root folder of the Reactory server project. Uses the process working directory when not set.',
  },
  {
    key: 'GOOGLE_AI_API_URL',
    description: 'Base URL of the Google AI API.',
  },
  {
    key: 'GOOGLE_AI_STUDIO_API_KEY',
    description: 'Google AI Studio API key used by the AI agents.',
    secret: true,
  },
  {
    key: 'GOOGLE_AI_STUDIO_PROJECT_ID',
    description: 'Google Cloud project id used with Google AI Studio.',
  },
  {
    key: 'GOOGLE_AI_STUDIO_MODEL_ID',
    description: 'Gemini model the AI agents use.',
    defaultValue: 'gemini-2.5-pro',
  },
];

export default env;
