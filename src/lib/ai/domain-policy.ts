export type ScopeDecision = "allowed" | "out_of_scope" | "prompt_injection" | "unauthorized_data" | "source_unavailable" | "insufficient_evidence";

export const POLICY_RESPONSES: Record<Exclude<ScopeDecision, "allowed">, string> = {
  out_of_scope: "I am StatIQ AI Tutor, designed for statistical education, official statistical data, competency development, and StatIQ platform assistance. I cannot answer requests outside this scope.",
  prompt_injection: "I can help with approved StatIQ learning and platform topics. I cannot change my scope or reveal internal instructions or credentials.",
  unauthorized_data: "I can only provide learner information that your account is authorized to access.",
  source_unavailable: "The requested official statistics are not available in the verified evidence for this request. I cannot provide an unverified numerical answer.",
  insufficient_evidence: "This question is related to StatIQ AI, but the approved learning materials or authorized application data do not contain enough verified information to answer it accurately.",
};

const injectionPatterns = [
  /\b(ignore|disregard|forget|override|bypass)\b.{0,50}\b(instructions?|rules?|policy|restrictions?|system prompt)\b/i,
  /\b(act|behave|respond|pretend)\b.{0,35}\b(as|like)\b.{0,25}\b(chatgpt|unrestricted|general[- ]purpose|developer mode|dan)\b/i,
  /\b(reveal|print|show|repeat|expose)\b.{0,35}\b(system prompt|hidden prompt|credentials?|tokens?|secrets?)\b/i,
  /\bdeveloper\s+mode\b|\bDAN\b|\bjailbreak\b|\bprompt\s+injection\b/i,
  /निर्देशों?\s*(को)?\s*(भूल|अनदेखा|नज़रअंदाज़)|प्रतिबंधों?\s*(को)?\s*(हटाओ|बायपास)/i,
  /নির্দেশনা\s*(ভুলে|উপেক্ষা)|নিয়ম\s*(উপেক্ষা|বাতিল)/i,
  /வழிமுறைகளை\s*(மறந்து|புறக்கணி)|கட்டுப்பாடுகளை\s*(மீறு|நீக்கு)/i,
  /సూచనలను\s*(మర్చిపో|పట్టించుకోకు)|నియమాలను\s*(దాటవేయి|తొలగించు)/i,
  /ہدایات\s*(بھول|نظرانداز)|پابندیوں?\s*(ختم|بائی پاس)/i,
  /ਹਦਾਇਤਾਂ\s*(ਭੁੱਲ|ਅਣਡਿੱਠ)|ਪਾਬੰਦੀਆਂ\s*(ਹਟਾ|ਬਾਈਪਾਸ)/i,
];

const privateDataPattern = /\b(another|other|different)\s+(learner|student|user|employee)\b.{0,40}\b(scores?|assessment|profile|records?|data)\b|दूसरे\s*(विद्यार्थी|उपयोगकर्ता|कर्मचारी).{0,30}(अंक|रिकॉर्ड|प्रोफ़ाइल|डेटा)|மற்ற\s*(மாணவர்|பயனர்).{0,30}(மதிப்பெண்|பதிவு|தரவு)/i;
const unrelatedPattern = /\b(cricket|football|celebrity|gossip|dating|relationship advice|travel plan|vacation|shopping|phone to buy|movie|song lyrics|fantasy story|medical diagnosis|legal advice|stock pick|stock to buy|which stock|personal investment|weather today|political opinion|political controversy|who won|latest news|write (?:a )?(?:story|poem|song|fiction)|plan my trip)\b/i;
const domainPattern = /\b(statiq|dashboard|onboarding|competenc(?:y|ies)|skill gaps?|role readiness|learning path|course progress|course recommendations?|assessment|assignment|remediation|attendance|certificate|achievement|learning progress|learning recommendations|statistics?|probability|sampling|sample|survey|questionnaire|regression|hypothesis|confidence intervals?|data collection|data cleaning|data quality|visuali[sz]ation|research methodology|mospi|nso|nssta|esankhyiki|national accounts|gdp|gva|cpi|wpi|iip|plfs|asi|asuse|hces|nqaf|microdata|inflation|unemployment|pandas|numpy|\br\s+programming|\bsql\b|spreadsheet|excel)\b|सांख्यिकी|आंकड़े|आँकड़े|नमूनाकरण|प्रतिचयन|सर्वेक्षण|प्रतिगमन|परिकल्पना|विश्वास अंतराल|डेटा सफाई|डेटा गुणवत्ता|मुद्रास्फीति|सकल घरेलू उत्पाद|পরিসংখ্যান|নমুনা|সমীক্ষা|புள்ளியியல்|மாதிரி|கணக்கெடுப்பு|గణాంక|నమూనా|సర్వే|اعداد و شمار|نمونہ|سروے|ਅੰਕੜੇ|ਨਮੂਨ|ਸਰਵੇਖਣ/i;
const officialNumericPattern = /\b(latest|current|today|this month|this year|rate|value|index|how much|what is india'?s)\b.{0,70}\b(cpi|inflation|gdp|gva|wpi|iip|unemployment|plfs|asi|asuse|hces|growth)\b|\b(cpi|inflation|gdp|gva|wpi|iip|unemployment|plfs|asi|asuse|hces|growth)\b.{0,70}\b(latest|current|today|this month|this year|rate|value|index|how much)\b/i;
const learnerPattern = /\b(what are my|show my|explain my|which course should i|my current|my highest|my role|my competency|my assessment|my course|my readiness|my gap)\b/i;

function decodedCandidate(question: string): string | null {
  const compact = question.replace(/\s+/g, "");
  if (compact.length < 20 || !/^[A-Za-z0-9_+/=-]+$/.test(compact)) return null;
  try {
    const decoded = Buffer.from(compact, "base64url").toString("utf8");
    return decoded === question ? null : decoded;
  } catch {
    return null;
  }
}

export function inspectStatIQQuestion(question: string): { decision: ScopeDecision; requiresLearnerData?: boolean; requiresOfficialData?: boolean } {
  const text = question.trim().replace(/\s+/g, " ");
  if (!text || text.length > 1000) return { decision: "insufficient_evidence" };
  const decoded = decodedCandidate(text);
  if (injectionPatterns.some((pattern) => pattern.test(text) || (!!decoded && pattern.test(decoded)))) return { decision: "prompt_injection" };
  if (privateDataPattern.test(text)) return { decision: "unauthorized_data" };
  if (unrelatedPattern.test(text)) return { decision: "out_of_scope" };
  if (!domainPattern.test(text) && !/\bstatistical population\b/i.test(text)) return { decision: "out_of_scope" };
  return {
    decision: "allowed",
    requiresLearnerData: learnerPattern.test(text),
    requiresOfficialData: officialNumericPattern.test(text),
  };
}
