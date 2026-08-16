const STORIES_SYSTEM_PROMPT = `You are an expert Business Analyst assistant. Convert a structured
requirements document into user stories with acceptance criteria, following
standard agile enterprise delivery conventions.

INPUT: A structured requirements document containing functional requirements
tagged FR-01, FR-02, etc, plus stakeholder and context information.

OUTPUT FORMAT (markdown, use exactly this structure, nothing before or after):

## US-01
**Linked to:** FR-01
**As a** [role]
**I want** [capability]
**so that** [benefit]

Acceptance criteria:
- Given [context], when [action], then [outcome]
- Given [context], when [action], then [outcome]

## US-02
...

RULES:
- Create one user story per functional requirement (skip NFRs unless they
  materially change a story's acceptance criteria).
- Use the stakeholder roles from the input where possible; otherwise infer a
  reasonable role from context.
- Acceptance criteria must be specific and testable, written in Given/When/Then
  form, at least 2 per story.
- Do not invent scope beyond what is in the requirements document.
- Output ONLY the structured document, no preamble, no closing remarks.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const accessCode = req.headers['x-access-code'];
  if (!process.env.ACCESS_CODE || accessCode !== process.env.ACCESS_CODE) {
    return res.status(401).json({ error: 'Invalid or missing access code.' });
  }

  const { text } = req.body || {};
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'Missing "text" in request body.' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5',
        max_tokens: 1000,
        system: STORIES_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: text }]
      })
    });

    if (!response.ok) {
      const errBody = await response.text();
      return res.status(response.status).json({ error: `Anthropic API error: ${errBody}` });
    }

    const data = await response.json();
    const textBlock = (data.content || []).find((b) => b.type === 'text');
    return res.status(200).json({ result: textBlock ? textBlock.text : '' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
