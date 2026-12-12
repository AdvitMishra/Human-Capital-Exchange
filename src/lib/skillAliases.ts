/**
 * Deterministic canonical skill alias map so variations like
 * "ReactJS", "React.js", and "React" always merge into one skill node.
 */

const ALIAS_RULES: Array<{ canonical: string; patterns: RegExp[] }> = [
  {
    canonical: 'React',
    patterns: [/^react(\.?js)?$/i, /^reactjs$/i, /^react\s*\d+$/i, /^react\s+hooks$/i, /^next\.?js\s*\/\s*react$/i],
  },
  {
    canonical: 'Frontend Development',
    patterns: [/^front[\s-]?end(\s+(dev|developer|development|engineering))?$/i, /^ui\s+engineering$/i, /^web\s+ui$/i],
  },
  {
    canonical: 'TypeScript',
    patterns: [/^typescript$/i, /^ts$/i, /^type\s*script$/i],
  },
  {
    canonical: 'JavaScript',
    patterns: [/^javascript$/i, /^js$/i, /^es6\+?$/i, /^ecmascript$/i],
  },
  {
    canonical: 'Data Engineering',
    patterns: [
      /^data\s+engineer(ing)?$/i,
      /^etl(\s+pipelines?)?$/i,
      /^elt(\s+pipelines?)?$/i,
      /^data\s+pipelines?$/i,
      /^apache\s+airflow$/i,
      /^airflow$/i,
      /^dbt$/i,
      /^apache\s+spark$/i,
      /^pyspark$/i,
      /^kafka$/i,
    ],
  },
  {
    canonical: 'Time-Series Forecasting',
    patterns: [
      /^time[\s-]?series(\s+(forecasting|analysis|modeling))?$/i,
      /^demand\s+forecasting$/i,
      /^sales\s+forecasting$/i,
      /^prophet$/i,
      /^arima$/i,
      /^sarima$/i,
      /^holt[\s-]?winters$/i,
      /^forecast\s+modeling$/i,
    ],
  },
  {
    canonical: 'Retail Domain Knowledge',
    patterns: [
      /^retail(\s+(domain|domain\s+knowledge|operations|analytics|merchandising))?$/i,
      /^merchandising$/i,
      /^demand\s+planning$/i,
      /^inventory\s+(planning|optimization|management)$/i,
      /^store\s+replenishment$/i,
      /^pos\s+analytics$/i,
      /^category\s+management$/i,
      /^omnichannel\s+retail$/i,
    ],
  },
  {
    canonical: 'Python',
    patterns: [/^python(\s*3)?$/i, /^pandas$/i, /^numpy$/i, /^scikit[\s-]?learn$/i],
  },
  {
    canonical: 'SQL',
    patterns: [/^sql$/i, /^t[\s-]?sql$/i, /^pl\/sql$/i, /^bigquery\s+sql$/i, /^snowflake\s+sql$/i],
  },
  {
    canonical: 'PostgreSQL',
    patterns: [/^postgres(ql)?$/i, /^psql$/i, /^pgvector$/i],
  },
  {
    canonical: 'Data Visualization',
    patterns: [
      /^data\s+viz(ualization)?$/i,
      /^dashboard(\s+design|\s+development)?$/i,
      /^tableau$/i,
      /^power\s*bi$/i,
      /^looker$/i,
      /^recharts$/i,
      /^d3(\.?js)?$/i,
    ],
  },
  {
    canonical: 'Node.js',
    patterns: [/^node(\.?js)?$/i, /^nodejs$/i, /^express(\.?js)?$/i],
  },
  {
    canonical: 'Cloud Data Warehousing',
    patterns: [/^snowflake$/i, /^bigquery$/i, /^redshift$/i, /^data\s+warehous(e|ing)$/i],
  },
];

export function canonicalizeSkillName(rawName: string): string {
  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  for (const rule of ALIAS_RULES) {
    if (rule.patterns.some((rx) => rx.test(cleaned))) {
      return rule.canonical;
    }
  }

  // Title-case unknown skills cleanly
  return cleaned
    .split(' ')
    .map((word) => (word.length <= 3 && word === word.toUpperCase() ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

export function mergeSkillAliases<T extends { skillName: string; canonicalName: string; aliasesFound: string[]; level: number; evidenceQuote: string; sourceContext: string; monthsAgo: number }>(
  skills: T[]
): T[] {
  const byCanonical = new Map<string, T>();

  for (const item of skills) {
    const canonical = canonicalizeSkillName(item.canonicalName || item.skillName);
    if (!canonical) continue;

    const aliasSet = new Set<string>(
      [item.skillName, ...(item.aliasesFound || [])]
        .map((a) => a.trim())
        .filter(Boolean)
    );

    const existing = byCanonical.get(canonical);
    if (!existing) {
      byCanonical.set(canonical, {
        ...item,
        skillName: canonical,
        canonicalName: canonical,
        aliasesFound: Array.from(aliasSet),
      });
    } else {
      const mergedAliases = new Set<string>([...existing.aliasesFound, ...aliasSet]);
      const useIncomingEvidence = item.level > existing.level || (item.level === existing.level && item.monthsAgo < existing.monthsAgo);
      byCanonical.set(canonical, {
        ...existing,
        level: Math.max(existing.level, item.level),
        monthsAgo: Math.min(existing.monthsAgo, item.monthsAgo),
        aliasesFound: Array.from(mergedAliases),
        evidenceQuote: useIncomingEvidence && item.evidenceQuote ? item.evidenceQuote : existing.evidenceQuote,
        sourceContext: useIncomingEvidence && item.sourceContext ? item.sourceContext : existing.sourceContext,
      });
    }
  }

  return Array.from(byCanonical.values()).slice(0, 20);
}
