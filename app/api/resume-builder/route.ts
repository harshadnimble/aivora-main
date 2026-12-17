import OpenAI from "openai";
import { resolveAiProvider } from "@/lib/aiProvider";

export const runtime = "nodejs";
export const maxDuration = 60;

const FACTS_ONLY = `Use only facts the user provided. Never invent employers, dates, degrees, certifications, skills, achievements, or numbers. Improve clarity and ATS readability while preserving the user's facts. Leave unknown values empty.`;
const RESUME_SHAPE = `Return a JSON object with title, targetRole, personal (fullName, jobTitle, email, phone, location, linkedin, portfolio), summary, experience (array of company, role, location, startDate, endDate, current, bullets), education (institution, degree, field, location, startDate, endDate, gpa, highlights), skills (technical, tools, soft arrays), projects (name, role, link, startDate, endDate, technologies, description, highlights), certifications (name, issuer, date, credentialId, url), languages (name, proficiency), and achievements (title, issuer, date, description). Use empty strings or arrays for missing information.`;

function jsonObject(value: string): Record<string, unknown> {
  const clean = value.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(clean);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("The AI returned invalid structured data. Please try again.");
  return parsed as Record<string, unknown>;
}

async function complete(prompt: string, system: string, json = true, userKey?: string) {
  const provider = resolveAiProvider(userKey);
  if (!provider.apiKey) throw Object.assign(new Error("AI is not configured. Add a key using the API key button or configure the site AI provider."), { status: 401 });
  const client = new OpenAI({ apiKey: provider.apiKey, baseURL: provider.baseURL });
  const result = await client.chat.completions.create({
    model: provider.model,
    max_tokens: 5000,
    ...(json ? { response_format: { type: "json_object" as const } } : {}),
    messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
  });
  return result.choices[0]?.message?.content?.trim() || "";
}

export async function POST(req: Request) {
  let body: Record<string, any>;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid request body." }, { status: 400 }); }
  const action = typeof body.action === "string" ? body.action : "";
  const userKey = req.headers.get("x-ai-key") ?? undefined;

  try {
    if (action === "generate-resume" || action === "parse-resume") {
      const input = action === "generate-resume" ? body.input : { resumeText: String(body.text || "").slice(0, 25000), enhance: body.enhance !== false, targetJobDescription: String(body.targetJobDescription || "").slice(0, 6000) };
      if (!input || typeof input !== "object") return Response.json({ error: "Resume details are required." }, { status: 400 });
      const text = await complete(`Create a polished, ATS-friendly resume as JSON following this shape:\n${RESUME_SHAPE}\n\nCandidate details:\n${JSON.stringify(input).slice(0, 22000)}\n\n${FACTS_ONLY}`, `You are an expert resume writer and parser. ${FACTS_ONLY}`, true, userKey);
      return Response.json({ resume: jsonObject(text) });
    }

    if (action === "assist") {
      const context = JSON.stringify(body.context || {}).slice(0, 14000);
      const currentText = String(body.text || "").slice(0, 8000);
      const jd = String(body.jobDescription || "").slice(0, 4000);
      if (body.assistAction === "suggest-skills") {
        const text = await complete(`Suggest only skills clearly supported by this resume. Return JSON with technical, tools, soft (string arrays), and note. Resume: ${context}\nTarget job: ${jd}`, `You are a cautious career advisor. Do not claim the candidate has a skill without evidence.`, true, userKey);
        return Response.json({ result: jsonObject(text) });
      }
      if (body.assistAction === "translate") {
        const text = await complete(`Translate resume prose into ${String(body.targetLanguage || "Spanish").slice(0, 60)}. Preserve proper nouns and return the same JSON shape:\n${RESUME_SHAPE}\nResume: ${context}\n${FACTS_ONLY}`, `You are a professional resume translator. ${FACTS_ONLY}`, true, userKey);
        return Response.json({ translatedResume: jsonObject(text) });
      }
      const prompts: Record<string, string> = {
        generate: `Draft concise content for the ${body.section || "resume"} section using the resume context.`,
        rewrite: `Rewrite this ${body.section || "resume"} text with clearer, stronger phrasing while preserving every fact.`,
        professional: `Make this ${body.section || "resume"} text professional and polished without changing facts.`,
        shorten: `Make this text more concise without losing key facts.`,
        expand: `Clarify and slightly expand this text using only facts in the resume context.`,
        "improve-wording": `Improve weak verbs and repetitive phrasing without changing facts.`,
        "fix-grammar": `Correct grammar, spelling, and tense with minimal changes.`,
        headline: `Write five distinct professional resume headlines grounded in this resume.`,
        "linkedin-summary": `Write a first-person LinkedIn About summary grounded in this resume.`,
        "career-objective": `Write a focused two-sentence career objective grounded in this resume.`,
        "tailor-job": `Give specific resume tailoring recommendations for this job description. Do not suggest claiming skills the candidate does not have.`,
        "tone-adjust": `Rewrite the summary in a ${String(body.targetTone || "Executive")} tone without changing facts.`,
      };
      const instruction = prompts[String(body.assistAction)] || prompts.rewrite;
      const suggestion = await complete(`${instruction}\n\nText:\n${currentText}\n\nResume context:\n${context}${jd ? `\n\nJob description:\n${jd}` : ""}`, `You are an expert ATS resume writing coach. ${FACTS_ONLY} Return clean text without markdown fences.`, false, userKey);
      return Response.json({ suggestion });
    }

    if (action === "ats-analyze") {
      if (!body.resume || typeof body.jobDescription !== "string" || body.jobDescription.trim().length < 25) return Response.json({ error: "Provide a resume and a job description of at least 25 characters." }, { status: 400 });
      const shape = `JSON object keys: overallScore (0-100 integer), keywordMatchPercent (integer), matchedKeywords, missingKeywords, relevantSkillsFound, recommendedSkillsToVerify (string arrays), categories (array of {name, score, status: strong|moderate|needs-work, summary}), formattingIssues (string array), contactChecks (array of {label, passed, detail}), sectionCompleteness (array of {section, status: complete|partial|missing, note}), experienceRelevance (string), readabilitySuggestions (string array), actionableRecommendations (array of {priority: high|medium|low, area, recommendation}), disclaimer (string).`;
      const text = await complete(`Compare this resume with the job description. Score honestly and never advise fabrication. Include the disclaimer that ATS systems vary and scores do not guarantee interviews.\n${shape}\nResume: ${JSON.stringify(body.resume).slice(0, 16000)}\nJob description: ${body.jobDescription.slice(0, 10000)}`, `You are a realistic ATS and technical recruiting specialist. Be calibrated, factual, and actionable.`, true, userKey);
      return Response.json({ analysis: jsonObject(text) });
    }

    if (action === "cover-letter") {
      if (!body.resume || !body.companyName || !body.jobTitle) return Response.json({ error: "Resume, company, and target job title are required." }, { status: 400 });
      const text = await complete(`Write a tailored cover letter. Return JSON with subjectLine, salutation, paragraphs (array of strings), and signOff. Company: ${String(body.companyName).slice(0, 200)}. Role: ${String(body.jobTitle).slice(0, 200)}. Hiring manager: ${String(body.hiringManager || "Hiring Manager").slice(0, 120)}. Tone: ${String(body.tone || "professional")}. Job description: ${String(body.jobDescription || "Not provided").slice(0, 6000)}. Resume: ${JSON.stringify(body.resume).slice(0, 15000)}. ${FACTS_ONLY}`, `You are an expert career writer. Ground all claims strictly in the resume. ${FACTS_ONLY}`, true, userKey);
      return Response.json({ coverLetter: jsonObject(text) });
    }

    return Response.json({ error: "Unknown resume-builder action." }, { status: 400 });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error && typeof error.status === "number" ? error.status : 502;
    const message = error instanceof Error ? error.message : "Resume AI request failed.";
    return Response.json({ error: message.slice(0, 500) }, { status });
  }
}
