// One shared list. Add or remove names here and the dropdown updates everywhere.
export const UNIVERSITIES = [
  // Public
  "University of Nairobi",
  "Kenyatta University",
  "Moi University",
  "Egerton University",
  "Jomo Kenyatta University of Agriculture and Technology",
  "Maseno University",
  "Masinde Muliro University of Science and Technology",
  "Technical University of Kenya",
  "Technical University of Mombasa",
  "Dedan Kimathi University of Technology",
  "Chuka University",
  "Multimedia University of Kenya",
  "Kisii University",
  "Meru University of Science and Technology",
  "South Eastern Kenya University",
  "Laikipia University",
  "Maasai Mara University",
  "Karatina University",
  "Pwani University",
  "Jaramogi Oginga Odinga University of Science and Technology",
  "University of Eldoret",
  "Kibabii University",
  "Machakos University",
  "Embu University",
  "Rongo University",
  "Taita Taveta University",
  "Murang'a University of Technology",
  "Co-operative University of Kenya",
  "Tom Mboya University",
  "Garissa University",
  "Kirinyaga University",
  // Private
  "Strathmore University",
  "United States International University Africa (USIU-Africa)",
  "Daystar University",
  "Catholic University of Eastern Africa",
  "Mount Kenya University",
  "Kenya Methodist University",
  "Africa Nazarene University",
  "Pan Africa Christian University",
  "Kabarak University",
  "Riara University",
  "KCA University",
  "Zetech University",
  "St. Paul's University",
  "Aga Khan University",
  "Great Lakes University of Kisumu",
  "Management University of Africa",
  "Gretsa University",
  "Lukenya University",
].sort((a, b) => a.localeCompare(b))

// Common abbreviations students type instead of the full name
const UNIVERSITY_ALIASES: Record<string, string[]> = {
  'University of Nairobi': ['uon'],
  'Kenyatta University': ['ku'],
  'Jomo Kenyatta University of Agriculture and Technology': ['jkuat'],
  'United States International University Africa (USIU-Africa)': ['usiu'],
  'Mount Kenya University': ['mku'],
  'Technical University of Kenya': ['tuk'],
  'Technical University of Mombasa': ['tum'],
  'Dedan Kimathi University of Technology': ['dekut'],
  'Masinde Muliro University of Science and Technology': ['mmust'],
  'South Eastern Kenya University': ['seku'],
  'Kenya Methodist University': ['kemu'],
  'Catholic University of Eastern Africa': ['cuea'],
  'KCA University': ['kcau'],
  'Jaramogi Oginga Odinga University of Science and Technology': ['jooust'],
  'Multimedia University of Kenya': ['mmu'],
  'Meru University of Science and Technology': ['must'],
  'Africa Nazarene University': ['anu'],
  'Co-operative University of Kenya': ['cuk'],
  "St. Paul's University": ['spu'],
}

const normalize = (text: string) => text.toLowerCase().replace(/[.'’]/g, '')

// Best matches first: exact abbreviation, starts with, a word starts with,
// abbreviation prefix, then anywhere in the name
export function searchUniversities(query: string): string[] {
  const q = normalize(query.trim())
  if (!q) return UNIVERSITIES

  const scored: { name: string; score: number }[] = []

  for (const name of UNIVERSITIES) {
    const n = normalize(name)
    const aliases = UNIVERSITY_ALIASES[name] ?? []
    let score = -1

    if (aliases.includes(q)) score = 0
    else if (n.startsWith(q)) score = 1
    else if (n.split(/[\s(\-)]+/).some((word) => word.startsWith(q))) score = 2
    else if (aliases.some((alias) => alias.startsWith(q))) score = 3
    else if (n.includes(q)) score = 4

    if (score >= 0) scored.push({ name, score })
  }

  return scored
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .map((item) => item.name)
}