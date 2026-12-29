/*
 * CompanySearchEngine
 * Zero-dependency fuzzy search engine supporting:
 * - Exact name match
 * - Previous / old name match
 * - Company number (CIN) exact & partial match
 * - Spelling mistakes (substitutions, insertions, deletions)
 * - Swapped adjacent characters (Optimal String Alignment / Damerau-Levenshtein)
 * - Missing & extra / repeated letters
 * - Incorrect spacing (merged words & split words)
 * - Partial company names & prefix matching
 * - Substring matching anywhere in a company name or word
 * - Fuzzy substring matching (spelling mistakes inside substrings, e.g., "Infratehc" -> "InfraTech")
 * - Word-order-independent matching
 * - Legal suffix & abbreviation normalization (Pvt Ltd <-> Private Limited, Ltd <-> Limited, etc.)
 * - Similarity-score ranking with transparent match explanations
 */
(function (root) {
  'use strict';

  const WORD_ABBREVIATIONS = {
    pvt: 'private',
    ltd: 'limited',
    ind: 'india',
    infra: 'infra',
    chem: 'chemicals',
    chems: 'chemicals',
    elec: 'electricals',
    elect: 'electricals',
    pkg: 'packaging',
    pack: 'packaging',
    soft: 'software',
    sw: 'software',
    log: 'logistics',
    logs: 'logistics',
    tex: 'textiles',
    text: 'textiles',
    trd: 'trading',
    stl: 'steels',
    stls: 'steels',
    hc: 'healthcare',
    hlth: 'healthcare',
    ag: 'agro',
    fd: 'foods',
    fds: 'foods',
  };

  const LEGAL_STOP_WORDS = new Set(['private', 'limited', 'pvt', 'ltd']);

  const STATUS_RANK = {
    Active: 4,
    Amalgamated: 3,
    'Under Liquidation': 2,
    'Strike Off': 1,
  };

  function normalizeText(raw) {
    if (!raw) return '';
    return String(raw)
      .toLowerCase()
      .replace(/[()[\]{},.;:'"&/\\\-_]+/g, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\bpvt\s+ltd\b/g, 'private limited')
      .replace(/\bprivate\s+ltd\b/g, 'private limited')
      .replace(/\bpvt\s+limited\b/g, 'private limited')
      .replace(/\bltd\b/g, 'limited')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripLegalSuffix(norm) {
    if (!norm) return '';
    return norm
      .replace(/\bprivate\s+limited\b$/g, '')
      .replace(/\blimited\b$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function compact(str) {
    return str ? str.replace(/[^a-z0-9]/g, '') : '';
  }

  function collapseRepeats(str) {
    return str ? str.replace(/(.)\1+/g, '$1') : '';
  }

  function normalizeCIN(raw) {
    return raw ? String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  }

  function looksLikeCINQuery(raw) {
    const clean = normalizeCIN(raw);
    if (!clean) return false;
    const digits = (clean.match(/\d/g) || []).length;
    // Any query containing digits or full/partial CIN pattern
    if (digits >= 2) return true;
    if (/^[UL]\d/.test(clean)) return true;
    if (/^(PTC|PLC)$/.test(clean)) return true;
    return false;
  }

  // Optimal String Alignment (Damerau-Levenshtein with adjacent transpositions = cost 1)
  function damerauLevenshtein(a, b) {
    const la = a.length;
    const lb = b.length;
    if (la === 0) return lb;
    if (lb === 0) return la;
    if (a === b) return 0;

    // Use 3-row rolling buffer for low memory
    let prevPrev = new Array(lb + 1);
    let prev = new Array(lb + 1);
    let curr = new Array(lb + 1);

    for (let j = 0; j <= lb; j++) prev[j] = j;

    for (let i = 1; i <= la; i++) {
      curr[0] = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= lb; j++) {
        const cb = b.charCodeAt(j - 1);
        const cost = ca === cb ? 0 : 1;
        let val = Math.min(
          prev[j] + 1,       // deletion
          curr[j - 1] + 1,   // insertion
          prev[j - 1] + cost // substitution
        );
        if (
          i > 1 &&
          j > 1 &&
          ca === b.charCodeAt(j - 2) &&
          a.charCodeAt(i - 2) === cb
        ) {
          val = Math.min(val, prevPrev[j - 2] + 1); // adjacent swap
        }
        curr[j] = val;
      }
      const tmp = prevPrev;
      prevPrev = prev;
      prev = curr;
      curr = tmp;
    }
    return prev[lb];
  }

  // Similarity ratio [0..1] based on Damerau-Levenshtein
  function osaSimilarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    const dist = damerauLevenshtein(a, b);
    const maxLen = Math.max(a.length, b.length);
    return Math.max(0, 1 - dist / maxLen);
  }

  // Best fuzzy substring distance of pattern `pat` inside `text`
  // Allows substitutions, insertions, deletions, and adjacent swaps!
  function bestSubstringMatch(pat, text) {
    const lp = pat.length;
    const lt = text.length;
    if (lp === 0 || lt === 0) return { dist: lp, sim: 0, start: 0, end: 0, exact: false };

    const exactIdx = text.indexOf(pat);
    if (exactIdx !== -1) {
      return {
        dist: 0,
        sim: 1,
        start: exactIdx,
        end: exactIdx + lp,
        exact: true,
      };
    }

    if (lp >= lt) {
      const dist = damerauLevenshtein(pat, text);
      return {
        dist,
        sim: Math.max(0, 1 - dist / Math.max(lp, lt)),
        start: 0,
        end: lt,
        exact: false,
      };
    }

    // Slide windows of length lp (and lp-1, lp+1 for missing/extra char inside substring)
    let bestDist = Infinity;
    let bestStart = 0;
    let bestEnd = lp;

    const minWin = Math.max(1, lp - 1);
    const maxWin = Math.min(lt, lp + 1);

    for (let w = minWin; w <= maxWin; w++) {
      for (let i = 0; i <= lt - w; i++) {
        const sub = text.slice(i, i + w);
        const d = damerauLevenshtein(pat, sub);
        if (d < bestDist) {
          bestDist = d;
          bestStart = i;
          bestEnd = i + w;
          if (bestDist === 1 && w === lp) {
            // Very strong fuzzy substring hit; still check exact already done above
            break;
          }
        }
      }
      if (bestDist === 0) break;
    }

    const sim = Math.max(0, 1 - bestDist / Math.max(lp, bestEnd - bestStart));
    return {
      dist: bestDist,
      sim,
      start: bestStart,
      end: bestEnd,
      exact: false,
    };
  }

  // Ordered subsequence ratio (good for missing letters like "blupk" -> "bluepeak")
  function subsequenceRatio(shortStr, longStr) {
    if (!shortStr || !longStr || shortStr.length > longStr.length) return 0;
    let si = 0;
    for (let li = 0; li < longStr.length && si < shortStr.length; li++) {
      if (shortStr[si] === longStr[li]) si++;
    }
    if (si < shortStr.length) return 0;
    return shortStr.length / longStr.length;
  }

  function makeAcronym(tokens) {
    return tokens.map(t => t[0]).join('');
  }

  function maxAllowedEdits(len) {
    if (len <= 2) return 0;
    if (len <= 4) return 1;
    if (len <= 7) return 2;
    if (len <= 11) return 3;
    return Math.floor(len * 0.32);
  }

  // Score one query token against one target token
  function scoreTokenPair(qTok, tTok) {
    if (qTok === tTok) {
      return { score: 1.0, kind: 'exact', dist: 0 };
    }

    // Known abbreviation expansion (e.g. chem -> chemicals, log -> logistics)
    if (WORD_ABBREVIATIONS[qTok] === tTok) {
      return { score: 0.94, kind: 'abbreviation', dist: 0 };
    }

    // Repeat-collapsed match (e.g. bluepeeak -> bluepeak, quilllon -> quillon)
    const qc = collapseRepeats(qTok);
    const tc = collapseRepeats(tTok);
    if (qc.length >= 2 && qc === tc) {
      return { score: 0.95, kind: 'fuzzy', dist: Math.abs(qTok.length - tTok.length) };
    }

    // Prefix match (partial word from start)
    if (qTok.length >= 2 && tTok.startsWith(qTok)) {
      const cov = qTok.length / tTok.length;
      return { score: 0.80 + 0.16 * cov, kind: 'partial', dist: 0 };
    }

    // Exact substring match inside a word (e.g. "tech" in "infratech", "peak" in "bluepeak")
    if (qTok.length >= 2 && tTok.includes(qTok)) {
      const cov = qTok.length / tTok.length;
      return { score: 0.76 + 0.17 * cov, kind: 'substring', dist: 0 };
    }

    // Direct Damerau-Levenshtein (catches swapped chars, spelling mistakes, missing/extra letters)
    const dist = damerauLevenshtein(qTok, tTok);
    const collapsedDist = damerauLevenshtein(qc, tc);
    const bestDist = Math.min(dist, collapsedDist);
    const maxLen = Math.max(qTok.length, tTok.length);
    const allowed = maxAllowedEdits(Math.min(qTok.length, tTok.length));

    if (bestDist <= allowed) {
      const sim = 1 - bestDist / maxLen;
      return {
        score: Math.max(0.55, 0.92 * sim),
        kind: 'fuzzy',
        dist: bestDist,
      };
    }

    // Fuzzy substring match (catches spelling mistake in substring, e.g., "tehc" in "infratech")
    if (qTok.length >= 3 && tTok.length >= qTok.length) {
      const sub = bestSubstringMatch(qTok, tTok);
      const subAllowed = qTok.length <= 4 ? 1 : 2;
      if (sub.dist <= subAllowed) {
        const cov = Math.min(1, qTok.length / tTok.length);
        const s = 0.60 + 0.24 * sub.sim * (0.65 + 0.35 * cov);
        return { score: s, kind: 'fuzzy_substring', dist: sub.dist };
      }
    }

    // Missing-letter subsequence match (e.g., "blupk" -> "bluepeak", "mnthn" -> "manthan")
    if (qTok.length >= 4) {
      const subseq = subsequenceRatio(qTok, tTok);
      if (subseq >= 0.6) {
        return { score: 0.54 + 0.26 * subseq, kind: 'fuzzy', dist: tTok.length - qTok.length };
      }
    }

    return { score: 0, kind: 'none', dist: Infinity };
  }

  function buildTargetIndex(rawText, normText, coreText, compactText, coreCompactText) {
    if (!rawText || !rawText.trim()) return null;
    const norm = normText || normalizeText(rawText);
    const core = coreText || stripLegalSuffix(norm);
    const comp = compactText || compact(norm);
    const coreComp = coreCompactText || compact(core);
    const tokens = norm.split(' ').filter(Boolean);
    const coreTokens = core.split(' ').filter(Boolean);

    return {
      raw: rawText,
      norm,
      core,
      compact: comp,
      coreCompact: coreComp,
      collapsed: collapseRepeats(comp),
      coreCollapsed: collapseRepeats(coreComp),
      tokens,
      coreTokens,
      acronym: makeAcronym(tokens),
      coreAcronym: makeAcronym(coreTokens),
    };
  }

  function scoreAgainstTarget(query, target, isOldName, tokenIDF) {
    if (!target) return null;

    const qRawLower = query.raw.toLowerCase().replace(/\s+/g, ' ').trim();
    const tRawLower = target.raw.toLowerCase().replace(/\s+/g, ' ').trim();
    const qNorm = query.norm;
    const qCore = query.core;
    const qComp = query.compact;
    const qCoreComp = query.coreCompact;
    const qCollapsed = query.collapsed;
    const qCoreCollapsed = query.coreCollapsed;
    const qTokens = query.tokens;
    const qCoreTokens = query.coreTokens;
    const qAllTokensAreCore = qCoreTokens.length > 0 && qCoreTokens.length === qTokens.length;

    // Helper: average IDF distinctiveness of query tokens present in target
    const computeIdfScore = (toks) => {
      if (!tokenIDF || !toks || toks.length === 0) return 0;
      let sum = 0;
      for (const t of toks) {
        sum += tokenIDF.get(t) ?? 0.9;
      }
      return sum / toks.length;
    };

    // Helper: detect if target contains a token starting with query (word-prefix) vs mid-word
    const hasWordPrefix = qCore.length >= 2 && target.tokens.some(t => t.startsWith(qCore));
    const isBrandPrefix = qCore.length >= 2 && target.coreTokens.length > 0 && target.coreTokens[0].startsWith(qCore);
    const idfBoost = Math.round(computeIdfScore(qCoreTokens.length ? qCoreTokens : qTokens) * 1000) / 1000;

    let bestScore = 0;
    let bestTier = 0;
    let bestKind = 'none';
    let bestDetail = '';
    let bestDist = 0;
    let bestIsFullExact = 0;
    let bestIsPrefix = hasWordPrefix ? 1 : 0;
    let bestIdf = idfBoost;

    const consider = (score, tier, kind, detail, dist = 0, extra = {}) => {
      if (score < 54) return;
      const fullExact = extra.isFullExact ? 1 : 0;
      const isPrefix = extra.isPrefix !== undefined ? (extra.isPrefix ? 1 : 0) : (hasWordPrefix ? 1 : 0);
      const idf = extra.idf !== undefined ? extra.idf : idfBoost;

      const isBetter =
        tier > bestTier ||
        (tier === bestTier && score > bestScore) ||
        (tier === bestTier && score === bestScore && fullExact > bestIsFullExact) ||
        (tier === bestTier && score === bestScore && fullExact === bestIsFullExact && isPrefix > bestIsPrefix);

      if (isBetter) {
        bestScore = score;
        bestTier = tier;
        bestKind = kind;
        bestDetail = detail;
        bestDist = dist;
        bestIsFullExact = fullExact;
        bestIsPrefix = isPrefix;
        bestIdf = idf;
      }
    };

    // 1. Exact RAW match (tier 10 for current name, tier 9 for exact previous name)
    if (qRawLower && qRawLower === tRawLower) {
      consider(
        isOldName ? 98.0 : 100,
        isOldName ? 9 : 10,
        isOldName ? 'previous_name_exact' : 'exact',
        isOldName ? `Matches previous name "${target.raw}"` : 'Exact registered name match',
        0,
        { isFullExact: true, isPrefix: true }
      );
    }

    // 2. Exact full NORMALIZED name match (tier 8 for current, tier 9 for previous exact)
    if (qNorm && qNorm === target.norm) {
      consider(
        isOldName ? 97.5 : 96.5,
        isOldName ? 9 : 8,
        isOldName ? 'previous_name_exact' : 'exact',
        isOldName ? `Matches previous name "${target.raw}"` : 'Exact normalized name match',
        0,
        { isFullExact: qRawLower === tRawLower, isPrefix: true }
      );
    }

    // 3. Exact core name match (user omitted Private Limited / Limited)
    if (qCore && qCore === target.core) {
      const sameForm = qAllTokensAreCore || qNorm === target.norm;
      const sc = isOldName ? (sameForm ? 97.0 : 96.8) : (sameForm ? 95.5 : 94.0);
      consider(
        sc,
        isOldName ? 9 : 8,
        isOldName ? 'previous_name_exact' : 'exact',
        isOldName ? `Matches previous name "${target.raw}"` : 'Exact core name match',
        0,
        { isFullExact: sameForm && qNorm === target.norm, isPrefix: true }
      );
    }

    // 4. Exact acronym / abbreviation match (e.g. "QAIPL", "CTPL", "MLPL")
    if (qComp.length >= 2 && (qComp === target.acronym || qComp === target.coreAcronym)) {
      consider(isOldName ? 84 : 88, 7, 'abbreviation', `Acronym match (${qComp.toUpperCase()})`, 0, { isPrefix: true });
    }

    // 5. Compact (spaceless) exact match -> handles incorrect spacing ("bluepeakinfra", "blue peak")
    if (qComp.length >= 3) {
      if (qComp === target.compact || (qCoreComp.length >= 3 && qCoreComp === target.coreCompact)) {
        const sc = isOldName ? 93.0 : 96.0;
        consider(sc, 7, 'spacing', 'Matched ignoring spaces', 0, { isPrefix: true });
      } else if (qCollapsed.length >= 3 && (qCollapsed === target.collapsed || (qCoreCollapsed.length >= 3 && qCoreCollapsed === target.coreCollapsed))) {
        consider(isOldName ? 89.0 : 92.0, 6, 'fuzzy', 'Matched with repeated letters & spacing normalized', 1, { isPrefix: true });
      }
    }

    // 6. Full-string / core-string prefix & substring match
    //    Word-prefix (especially brand word prefix!) ranks strictly above mid-word substrings
    if (qCore.length >= 2) {
      const isShortFragment = qCore.length <= 2;
      if (target.core.startsWith(qCore) || target.norm.startsWith(qNorm)) {
        const cov = Math.min(1, qCore.length / Math.max(1, target.core.length));
        const sc = (isOldName ? 83 : 87) + 9 * cov + (isBrandPrefix ? 1.5 : 0);
        const tier = isShortFragment ? 2 : 4;
        consider(sc, tier, isOldName ? 'previous_name' : 'partial', `Starts with "${qCore}"`, 0, { isPrefix: true });
      } else if (hasWordPrefix) {
        const cov = Math.min(1, qCore.length / Math.max(1, target.core.length));
        const exactTok = target.coreTokens.includes(qCore);
        const tokIdf = tokenIDF ? (tokenIDF.get(qCore) ?? 0.9) : 0.9;
        // Brand/distinctive token match ranks above generic words like "india", "steels", "limited"
        const sc = (isOldName ? 79 : 83) + 7 * cov + (exactTok ? 3 : 0) + tokIdf * 3;
        const tier = isShortFragment ? 2 : (exactTok && tokIdf >= 0.55 ? 4 : 3);
        consider(sc, tier, isOldName ? 'previous_name' : 'partial', `Matches word starting with "${qCore}"`, 0, { isPrefix: true, idf: tokIdf });
      } else if (target.core.includes(qCore) || target.norm.includes(qNorm)) {
        const cov = Math.min(1, qCore.length / Math.max(1, target.core.length));
        const sc = (isOldName ? 76 : 80) + 10 * cov;
        const tier = isShortFragment ? 2 : 3;
        consider(sc, tier, isOldName ? 'previous_name' : 'substring', `Contains "${qCore}"`, 0, { isPrefix: false });
      }
    }

    // 7. Compact substring match (catches "peakinfra", "brookesteels" even with missing/wrong spaces!)
    if (qCoreComp.length >= 3 && target.coreCompact.includes(qCoreComp)) {
      const cov = Math.min(1, qCoreComp.length / Math.max(1, target.coreCompact.length));
      const sc = (isOldName ? 75 : 79) + 12 * cov;
      const kind = isOldName ? 'previous_name' : (qCoreComp.length === target.coreCompact.length ? 'spacing' : 'substring');
      const tier = qCoreComp.length === target.coreCompact.length ? 7 : 3;
      consider(sc, tier, kind, `Substring match ignoring spaces ("${query.raw.trim()}")`, 0, { isPrefix: target.coreCompact.startsWith(qCoreComp) });
    }

    // 8. Token-level & word-order-independent matching
    //    Use qCoreTokens when available so "Pvt Ltd" doesn't dominate similarity
    const activeQTokens = qCoreTokens.length > 0 ? qCoreTokens : qTokens;
    const activeTTokens = qCoreTokens.length > 0 ? target.coreTokens : target.tokens;

    if (activeQTokens.length > 0 && activeTTokens.length > 0) {
      const usedTargets = new Set();
      let totalScore = 0;
      let weightedSum = 0;
      let weightTotal = 0;
      let exactCount = 0;
      let fuzzyCount = 0;
      let substringCount = 0;
      let partialCount = 0;
      let abbrevCount = 0;
      let totalDist = 0;
      const matchedPositions = [];
      let matchedAny = false;
      let matchedBrandExact = false;

      for (const qt of activeQTokens) {
        let bestPair = { score: 0, kind: 'none', dist: Infinity };
        let bestIdx = -1;

        for (let ti = 0; ti < activeTTokens.length; ti++) {
          if (usedTargets.has(ti)) continue;
          const pair = scoreTokenPair(qt, activeTTokens[ti]);
          if (pair.score > bestPair.score) {
            bestPair = pair;
            bestIdx = ti;
          }
        }

        const w = tokenIDF ? (tokenIDF.get(qt) ?? 0.9) : 0.9;
        weightTotal += w;

        if (bestIdx !== -1 && bestPair.score >= 0.52) {
          usedTargets.add(bestIdx);
          totalScore += bestPair.score;
          weightedSum += bestPair.score * w;
          matchedPositions.push(bestIdx);
          matchedAny = true;
          if (bestIdx === 0 && (bestPair.kind === 'exact' || bestPair.kind === 'partial')) {
            matchedBrandExact = true;
          }
          if (bestPair.kind === 'exact') exactCount++;
          else if (bestPair.kind === 'abbreviation') abbrevCount++;
          else if (bestPair.kind === 'partial') partialCount++;
          else if (bestPair.kind === 'substring') substringCount++;
          else {
            fuzzyCount++;
            totalDist += bestPair.dist;
          }
        }
      }

      if (matchedAny) {
        const matchedCount = usedTargets.size;
        const queryCoverage = matchedCount / activeQTokens.length;
        const targetCoverage = matchedCount / activeTTokens.length;

        // Require meaningful token coverage for multi-word queries
        if (activeQTokens.length === 1 || queryCoverage >= 0.5) {
          const avgTokenScore = weightTotal > 0 ? weightedSum / weightTotal : (totalScore / activeQTokens.length);

          // Detect if word order differs from target order
          let outOfOrder = false;
          for (let i = 1; i < matchedPositions.length; i++) {
            if (matchedPositions[i] < matchedPositions[i - 1]) {
              outOfOrder = true;
              break;
            }
          }

          let combined =
            avgTokenScore * 0.76 +
            targetCoverage * 0.14 +
            queryCoverage * 0.10;

          // Legal suffix alignment bonus/penalty when supplied
          if (qTokens.length > qCoreTokens.length) {
            const qIsPvt = qNorm.includes('private limited');
            const tIsPvt = target.norm.includes('private limited');
            if (qIsPvt === tIsPvt) combined += 0.025;
            else combined -= 0.03;
          }

          let score = Math.min(96.5, combined * 96.5);
          if (isOldName && exactCount < activeQTokens.length) score -= 2.0;
          if (outOfOrder) score -= 1.0;

          let kind = isOldName ? 'previous_name' : 'fuzzy';
          let tier = 2;
          let detail = '';

          const isAllCoreMatched = matchedCount === activeTTokens.length && matchedCount === activeQTokens.length;

          if (isOldName) {
            if (exactCount === activeQTokens.length && isAllCoreMatched && !outOfOrder) {
              kind = 'previous_name_exact';
              tier = 9;
            } else if (exactCount === activeQTokens.length && isAllCoreMatched && outOfOrder) {
              kind = 'previous_name';
              tier = 5;
            } else if (fuzzyCount > 0 && isAllCoreMatched) {
              kind = 'previous_name';
              tier = 6;
            } else {
              kind = 'previous_name';
              tier = matchedBrandExact ? 4 : 3;
            }
            detail = fuzzyCount > 0
              ? `Approximate match on previous name (edit distance ${totalDist})`
              : `Matched previous name "${target.raw}"`;
          } else if (outOfOrder && fuzzyCount === 0 && isAllCoreMatched) {
            kind = 'word_order';
            tier = 5;
            detail = 'Matched words in different order';
          } else if (exactCount === activeQTokens.length) {
            if (targetCoverage >= 0.99) {
              kind = 'exact';
              tier = outOfOrder ? 5 : 8;
              detail = 'Matched all core words';
            } else {
              kind = 'partial';
              tier = matchedBrandExact ? 4 : 3;
              detail = `Matched ${matchedCount}/${activeTTokens.length} words`;
            }
          } else if (abbrevCount > 0 && fuzzyCount === 0) {
            kind = 'abbreviation';
            tier = 4;
            detail = 'Matched using abbreviation';
          } else if (partialCount > 0 && fuzzyCount === 0) {
            kind = 'partial';
            tier = matchedBrandExact ? 4 : 3;
            detail = 'Partial word match';
          } else if (substringCount > 0 && fuzzyCount === 0) {
            kind = 'substring';
            tier = 3;
            detail = 'Substring match inside name';
          } else {
            kind = 'fuzzy';
            tier = isAllCoreMatched && totalDist <= 2 && avgTokenScore >= 0.78 ? 6 : 2;
            detail = totalDist > 0 ? `Approximate match (edit distance ${totalDist})` : 'Approximate match';
          }

          consider(score, tier, kind, detail, totalDist, {
            isPrefix: partialCount > 0 || matchedBrandExact || exactCount > 0,
            idf: idfBoost,
          });
        }
      }
    }

    // 9. Full compact string fuzzy match (merged words WITH typos or swapped chars)
    if (qCoreComp.length >= 4) {
      const fullSim = osaSimilarity(qCoreComp, target.coreCompact);
      const colSim = osaSimilarity(qCoreCollapsed, target.coreCollapsed);
      const bestFullSim = Math.max(fullSim, colSim);
      const fullDist = Math.min(
        damerauLevenshtein(qCoreComp, target.coreCompact),
        damerauLevenshtein(qCoreCollapsed, target.coreCollapsed)
      );
      if (bestFullSim >= 0.65) {
        const sc = (isOldName ? 84 : 89) * bestFullSim + (bestFullSim > 0.85 ? 4 : 0);
        const tier = bestFullSim >= 0.78 ? 6 : 2;
        consider(
          sc,
          tier,
          isOldName ? 'previous_name' : 'fuzzy',
          isOldName ? `Approximate match on previous name (edit distance ${fullDist})` : `Approximate match (edit distance ${fullDist})`,
          fullDist,
          { isPrefix: true }
        );
      }

      // Fuzzy substring on compact string
      if (qCoreComp.length >= 4 && target.coreCompact.length >= qCoreComp.length) {
        const sub = bestSubstringMatch(qCoreComp, target.coreCompact);
        const subAllowed = qCoreComp.length <= 5 ? 1 : (qCoreComp.length <= 9 ? 2 : 3);
        if (sub.dist <= subAllowed) {
          const cov = Math.min(1, qCoreComp.length / Math.max(1, target.coreCompact.length));
          const sc = (isOldName ? 68 : 72) + 18 * sub.sim * (0.55 + 0.45 * cov);
          consider(
            sc,
            sub.exact ? 3 : 2,
            isOldName ? 'previous_name' : (sub.exact ? 'substring' : 'fuzzy'),
            sub.exact
              ? `Contains "${query.raw.trim()}"`
              : `Fuzzy substring match (edit distance ${sub.dist})`,
            sub.dist,
            { isPrefix: sub.start === 0 }
          );
        }
      }
    }

    if (bestScore < 54) return null;

    return {
      score: Math.round(Math.min(100, bestScore) * 10) / 10,
      rankTier: bestTier,
      isFullExact: bestIsFullExact,
      isPrefix: bestIsPrefix,
      idfWeight: bestIdf,
      kind: bestKind,
      detail: bestDetail,
      dist: bestDist,
      matchedText: target.raw,
      matchedField: isOldName ? 'old_name' : 'name',
    };
  }

  function scoreCIN(queryCIN, targetCIN) {
    if (!queryCIN || !targetCIN) return null;
    if (queryCIN === targetCIN) {
      return {
        score: 100,
        rankTier: 10,
        isFullExact: 1,
        isPrefix: 1,
        idfWeight: 1,
        kind: 'company_number_exact',
        detail: 'Exact company number (CIN) match',
        matchedText: targetCIN,
        matchedField: 'company_number',
        dist: 0,
      };
    }
    const idx = targetCIN.indexOf(queryCIN);
    if (idx !== -1 && queryCIN.length >= 2) {
      const cov = queryCIN.length / targetCIN.length;
      const startBonus = idx === 0 ? 5 : 0;
      const endBonus = idx + queryCIN.length === targetCIN.length ? 4 : 0;
      const score = Math.min(98, 76 + 20 * cov + startBonus + endBonus);
      return {
        score: Math.round(score * 10) / 10,
        rankTier: 6,
        isFullExact: 0,
        isPrefix: idx === 0 ? 1 : 0,
        idfWeight: 1,
        kind: 'company_number_partial',
        detail: `Company number contains "${queryCIN}"`,
        matchedText: targetCIN,
        matchedField: 'company_number',
        dist: 0,
      };
    }
    return null;
  }

  const MATCH_LABELS = {
    exact: 'Exact match',
    company_number_exact: 'Exact CIN match',
    company_number_partial: 'Partial CIN match',
    previous_name_exact: 'Previous name match',
    previous_name: 'Previous name match',
    abbreviation: 'Abbreviation match',
    spacing: 'Spacing fix',
    word_order: 'Word order match',
    substring: 'Substring match',
    partial: 'Partial match',
    fuzzy: 'Approximate match',
  };

  class CompanySearchEngine {
    constructor(companies, previousNames) {
      this.companies = companies || [];
      this.previousNames = previousNames || [];

      // Group previous names by company_number so even multiple historic names stay linked
      const prevByCIN = new Map();
      for (const pn of this.previousNames) {
        const cin = pn.company_number;
        if (!prevByCIN.has(cin)) prevByCIN.set(cin, []);
        prevByCIN.get(cin).push(pn);
      }

      // Build pre-indexed entries
      this.index = this.companies.map(c => {
        const cin = String(c.company_number || '').trim();
        const cinNorm = normalizeCIN(cin);
        const nameTarget = buildTargetIndex(
          c.name,
          c.name_normalized,
          c.name_core,
          c.name_compact,
          c.name_core_compact
        );

        const prevRecords = prevByCIN.get(cin) || [];
        const oldTargets = [];
        if (prevRecords.length > 0) {
          for (const pr of prevRecords) {
            const t = buildTargetIndex(
              pr.old_name,
              pr.old_name_normalized,
              pr.old_name_core,
              pr.old_name_compact,
              pr.old_name_core ? compact(pr.old_name_core) : ''
            );
            if (t) oldTargets.push(t);
          }
        } else if (c.old_name && c.old_name.trim()) {
          const t = buildTargetIndex(
            c.old_name,
            c.old_name_normalized,
            c.old_name_core,
            c.old_name_compact,
            c.old_name_core ? compact(c.old_name_core) : ''
          );
          if (t) oldTargets.push(t);
        }

        return {
          company: c,
          cinNorm,
          nameTarget,
          oldTargets,
        };
      });

      // Compute normalized IDF token weights dynamically from the loaded dataset
      // Rare brand words score close to 1.0; generic words (limited, private, india, steels) score lower.
      const docFreq = new Map();
      for (const entry of this.index) {
        const seen = new Set();
        if (entry.nameTarget) {
          for (const t of entry.nameTarget.tokens) seen.add(t);
        }
        for (const ot of entry.oldTargets) {
          for (const t of ot.tokens) seen.add(t);
        }
        for (const t of seen) {
          docFreq.set(t, (docFreq.get(t) || 0) + 1);
        }
      }
      const totalDocs = Math.max(1, this.index.length);
      const maxLog = Math.log(totalDocs + 1);
      this.tokenIDF = new Map();
      for (const [t, df] of docFreq.entries()) {
        const idf = Math.max(0.05, Math.min(1, Math.log((totalDocs + 1) / (df + 0.5)) / maxLog));
        this.tokenIDF.set(t, idf);
      }
    }

    analyzeQuery(rawQuery) {
      const raw = String(rawQuery || '').trim();
      const norm = normalizeText(raw);
      const core = stripLegalSuffix(norm);
      const comp = compact(norm);
      const coreComp = compact(core);
      const tokens = norm.split(' ').filter(Boolean);
      const coreTokens = core.split(' ').filter(Boolean);
      const cinQuery = normalizeCIN(raw);
      return {
        raw,
        norm,
        core,
        compact: comp,
        coreCompact: coreComp,
        collapsed: collapseRepeats(comp),
        coreCollapsed: collapseRepeats(coreComp),
        tokens,
        coreTokens,
        cinQuery,
        isCINLike: looksLikeCINQuery(raw),
      };
    }

    search(rawQuery, options = {}) {
      const {
        limit = 50,
        status = 'ALL',
        state = 'ALL',
        matchFilter = 'ALL', // 'ALL' | 'current' | 'previous' | 'cin'
        minScore = 54,
      } = options;

      const query = this.analyzeQuery(rawQuery);
      if (!query.raw) {
        return {
          query,
          results: [],
          totalMatches: 0,
        };
      }

      const results = [];

      for (const entry of this.index) {
        const c = entry.company;
        if (status !== 'ALL' && c.status !== status) continue;
        if (state !== 'ALL' && c.state !== state) continue;

        let best = null;
        const pickBest = (candidate) => {
          if (!candidate) return;
          if (!best) {
            best = candidate;
            return;
          }
          if (candidate.rankTier > best.rankTier) {
            best = candidate;
          } else if (candidate.rankTier === best.rankTier && candidate.score > best.score) {
            best = candidate;
          }
        };

        // Check CIN / company number
        if (query.cinQuery.length >= 2) {
          pickBest(scoreCIN(query.cinQuery, entry.cinNorm));
        }

        // Check current name
        pickBest(scoreAgainstTarget(query, entry.nameTarget, false, this.tokenIDF));

        // Check previous / old names
        for (const oldT of entry.oldTargets) {
          pickBest(scoreAgainstTarget(query, oldT, true, this.tokenIDF));
        }

        if (!best || best.score < minScore) continue;

        if (matchFilter === 'current' && best.matchedField !== 'name') continue;
        if (matchFilter === 'previous' && best.matchedField !== 'old_name') continue;
        if (matchFilter === 'cin' && best.matchedField !== 'company_number') continue;

        results.push({
          company: c,
          score: best.score,
          rankTier: best.rankTier,
          isFullExact: best.isFullExact,
          isPrefix: best.isPrefix,
          idfWeight: best.idfWeight,
          matchType: best.kind,
          matchLabel: MATCH_LABELS[best.kind] || 'Approximate match',
          matchedField: best.matchedField,
          matchedText: best.matchedText,
          matchDetail: best.detail,
          editDistance: best.dist,
        });
      }

      // Deterministic 9-tier relevance ranking + tie-breakers:
      // 1. rankTier (exact current > exact previous > normalized > compact > strong fuzzy > word-order > distinctive token > substring > broad fragment)
      // 2. score descending
      // 3. full exact match with legal suffix before core-only match
      // 4. word-prefix match before mid-word substring
      // 5. IDF distinctiveness (brand words before generic sector/qualifier words like india/steels/limited)
      // 6. shorter registered name first
      // 7. Active status preferred
      // 8. alphabetical by name, then CIN (100% deterministic)
      results.sort((a, b) => {
        if (b.rankTier !== a.rankTier) return b.rankTier - a.rankTier;
        if (b.score !== a.score) return b.score - a.score;
        if (b.isFullExact !== a.isFullExact) return b.isFullExact - a.isFullExact;
        if (b.isPrefix !== a.isPrefix) return b.isPrefix - a.isPrefix;
        if (b.idfWeight !== a.idfWeight) return b.idfWeight - a.idfWeight;
        const lenDiff = a.company.name.length - b.company.name.length;
        if (lenDiff !== 0) return lenDiff;
        const sa = STATUS_RANK[a.company.status] || 0;
        const sb = STATUS_RANK[b.company.status] || 0;
        if (sb !== sa) return sb - sa;
        const cmp = a.company.name.localeCompare(b.company.name);
        if (cmp !== 0) return cmp;
        return a.company.company_number.localeCompare(b.company.company_number);
      });

      return {
        query,
        totalMatches: results.length,
        results: limit > 0 ? results.slice(0, limit) : results,
      };
    }
  }

  // Export for both browser and Node.js
  CompanySearchEngine.normalizeText = normalizeText;
  CompanySearchEngine.damerauLevenshtein = damerauLevenshtein;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CompanySearchEngine;
  } else {
    root.CompanySearchEngine = CompanySearchEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
