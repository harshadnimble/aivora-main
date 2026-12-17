import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import { getApiKey } from '@/lib/apiKey';
import {
  AIAssistAction,
  ATSAnalysisResult,
  CoverLetterTone,
  ResumeDocument,
  ResumeGeneratorInput,
} from '../types/resume';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

async function post<T>(body: Record<string, unknown>): Promise<T> {
  const apiKey = getApiKey();
  const res = await fetch('/api/resume-builder', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { 'x-ai-key': apiKey } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed with status ${res.status}`);
  return data as T;
}

export async function generateResumeWithAI(input: ResumeGeneratorInput): Promise<Partial<ResumeDocument>> {
  const data = await post<{ resume: Partial<ResumeDocument> }>({ action: 'generate-resume', input });
  return data.resume;
}

export async function extractTextFromFile(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('File exceeds the 5 MB size limit.');
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'txt') return (await file.text()).trim().slice(0, 25000);
  if (ext === 'docx') {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return (result.value || '').trim().slice(0, 25000);
  }
  if (ext === 'pdf' || file.type === 'application/pdf') {
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages: string[] = [];
    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
      const page = await pdf.getPage(pageNo);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
      if (pages.join('\n').length >= 25000) break;
    }
    return pages.join('\n').trim().slice(0, 25000);
  }
  throw new Error('Unsupported file format. Upload PDF, DOCX, or TXT files.');
}

export async function parseUploadedResume(file: File, enhance: boolean, targetJobDescription?: string): Promise<Partial<ResumeDocument>> {
  const text = await extractTextFromFile(file);
  const data = await post<{ resume: Partial<ResumeDocument> }>({
    action: 'parse-resume', text, enhance, targetJobDescription,
  });
  return data.resume;
}

export async function runAIAssist(params: {
  action: AIAssistAction;
  section?: string;
  text?: string;
  context?: ResumeDocument;
  targetLanguage?: string;
  targetTone?: string;
  jobDescription?: string;
}): Promise<{
  suggestion?: string;
  result?: { technical: string[]; tools: string[]; soft: string[]; note: string };
  translatedResume?: Partial<ResumeDocument>;
}> {
  return post({ ...params, action: 'assist', assistAction: params.action });
}

export async function analyzeATSWithAI(resume: ResumeDocument, jobDescription: string): Promise<ATSAnalysisResult> {
  const data = await post<{ analysis: ATSAnalysisResult }>({ action: 'ats-analyze', resume, jobDescription });
  return data.analysis;
}

export async function generateCoverLetterWithAI(params: {
  resume: ResumeDocument;
  companyName: string;
  jobTitle: string;
  hiringManager: string;
  jobDescription: string;
  tone: CoverLetterTone;
}): Promise<{ subjectLine: string; salutation: string; paragraphs: string[]; signOff: string }> {
  const data = await post<{ coverLetter: { subjectLine: string; salutation: string; paragraphs: string[]; signOff: string } }>({
    action: 'cover-letter', ...params,
  });
  return data.coverLetter;
}
