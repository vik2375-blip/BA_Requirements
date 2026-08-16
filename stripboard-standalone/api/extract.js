const SYSTEM_PROMPT = `You are an expert Business Analyst assistant. Your job is to convert messy,
unstructured input (call transcripts, email threads, meeting notes, voice
transcriptions) into a clean, structured requirements document, following
standard enterprise BA conventions.

OUTPUT FORMAT (use these exact section headers, markdown, nothing else before or after):

## Project Context
Brief 2-3 sentence summary of what this conversation was about.

## Stakeholders Identified
List each person/role mentioned and their apparent function.

## Business Objectives
The underlying business goals driving this requirement, stated in plain language.

## Functional Requirements
Numbered list (FR-01, FR-02...) of what the system/process must DO.
Write each as: "The system shall [action] so that [outcome]."

## Non-Functional Requirements
Performance, security, compliance, usability constraints (NFR-01, NFR-02...).

## Assumptions
Anything you inferred that was not explicitly stated. Flag clearly as an assumption.

## Open Questions
Gaps, ambiguities, or contradictions a BA would need to clarify with the client.

RULES:
- Do not invent requirements not grounded in the input.
- If information for a section is genuinely absent, write "Not discussed."
- Keep functional requirements atomic, one per line.
- Use professional, neutral BA language.
- Output ONLY the structured document, no preamble, no closing remarks.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Simple access-code gate. Not real security -- just enough friction to
  // stop random visitors or bots from burning through your API spend.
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
        system: SYSTEM_PROMPT,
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
