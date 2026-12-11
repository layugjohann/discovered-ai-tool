# Browser-only tool, no server, drafts instead of sending

The tool runs entirely in the Office Manager's browser: the Export is read locally, and the output is email drafts (`.eml`) she sends herself, not emails sent by the tool. We chose this so candidate personal data never leaves the customer's machine, so nothing needs installing or hosting credentials, and so a person still reviews every message before it reaches a Hiring Manager.

## Consequences

- The tool cannot run on its own on Monday morning; the Office Manager still drops in the file once a week. Removing that step means a server-side job reading from the Discovered API, which is a separate product decision (see the "what next" note), not an extension of this tool.
- Hiring Manager emails and Job → Manager mappings are remembered per browser, not shared across the office.
