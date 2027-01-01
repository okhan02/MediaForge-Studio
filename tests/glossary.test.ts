import { describe, expect, it } from 'vitest';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_ENTRIES,
  REQUIRED_GLOSSARY_TERM_IDS,
  getGlossaryEntry,
  searchGlossaryEntries,
} from '../shared/glossary';
import { KNOWLEDGE_ALLOWLIST } from '../shared/knowledge';

describe('R17-B Offline Glossary', () => {
  it('contains unique IDs and complete required fields for every entry', () => {
    const ids = new Set<string>();
    expect(GLOSSARY_ENTRIES.length).toBeGreaterThanOrEqual(REQUIRED_GLOSSARY_TERM_IDS.length);

    for (const entry of GLOSSARY_ENTRIES) {
      expect(entry.id.trim().length).toBeGreaterThan(0);
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);

      expect(entry.term.trim().length).toBeGreaterThan(0);
      expect(entry.shortSummary.trim().length).toBeGreaterThan(0);
      expect(entry.details.trim().length).toBeGreaterThan(0);
      expect(entry.technicalNames.length).toBeGreaterThan(0);
      expect(entry.aliases.length).toBeGreaterThan(0);
    }
  });

  it('includes all 6 explicitly required R17-B concepts', () => {
    for (const requiredId of REQUIRED_GLOSSARY_TERM_IDS) {
      const entry = getGlossaryEntry(requiredId);
      expect(entry, `Missing required glossary term: ${requiredId}`).toBeDefined();
      expect(entry!.shortSummary.length).toBeGreaterThan(20);
      expect(entry!.details.length).toBeGreaterThan(40);
    }
  });

  it('includes core UI terminology entries already present in MediaForge Studio', () => {
    const coreIds = [
      'bitrate',
      'resolution-and-framerate',
      'encoding-vs-stream-copy',
      'lossy-vs-lossless',
      'hardware-vs-software-encoding',
      'encoder-preset',
      'faststart-and-stream-mapping',
      'quality-metrics',
    ];
    for (const id of coreIds) {
      expect(getGlossaryEntry(id), `Missing core UI term: ${id}`).toBeDefined();
    }
  });

  it('has valid cross-references and leaves the 26-article Toolkit allowlist intact', () => {
    expect(KNOWLEDGE_ALLOWLIST).toHaveLength(26);
    const validArticleIds = new Set(KNOWLEDGE_ALLOWLIST.map((a) => a.id));
    const validTermIds = new Set(GLOSSARY_ENTRIES.map((e) => e.id));

    for (const entry of GLOSSARY_ENTRIES) {
      if (entry.relatedArticleId) {
        expect(
          validArticleIds.has(entry.relatedArticleId),
          `${entry.id} references unknown article ${entry.relatedArticleId}`
        ).toBe(true);
      }
      for (const relId of entry.relatedTermIds ?? []) {
        expect(relId).not.toBe(entry.id);
        expect(
          validTermIds.has(relId),
          `${entry.id} references unknown related term ${relId}`
        ).toBe(true);
      }
    }
  });

  it('supports abbreviation, alias, and FFmpeg flag lookups deterministically', () => {
    const cases: Array<[string, string]> = [
      ['CRF', 'crf'],
      ['SAR', 'sar'],
      ['pix_fmt', 'pixel-format'],
      ['2-pass', 'two-pass-encoding'],
      ['VMAF', 'quality-metrics'],
      ['NVENC', 'hardware-vs-software-encoding'],
      ['keyframe', 'keyframe-stream-copy-trimming'],
      ['container', 'container-vs-codec'],
    ];

    for (const [query, expectedTopId] of cases) {
      const results = searchGlossaryEntries(query);
      expect(results.length, `Expected results for query "${query}"`).toBeGreaterThan(0);
      expect(results[0].entry.id, `Expected "${expectedTopId}" first for "${query}"`).toBe(
        expectedTopId
      );
      // Determinism check
      expect(searchGlossaryEntries(query).map((r) => r.entry.id)).toEqual(
        results.map((r) => r.entry.id)
      );
    }
  });

  it('handles empty queries, category filters, and unmatched queries safely', () => {
    const emptyAll = searchGlossaryEntries('   ');
    expect(emptyAll).toHaveLength(GLOSSARY_ENTRIES.length);
    expect(emptyAll.every((r) => r.score === 0)).toBe(true);

    const videoOnly = searchGlossaryEntries('', 'video');
    expect(videoOnly.length).toBeGreaterThan(0);
    expect(videoOnly.every((r) => r.entry.category === 'video')).toBe(true);

    const unmatched = searchGlossaryEntries('zzz_nonexistent_term_xyz');
    expect(unmatched).toEqual([]);

    expect(GLOSSARY_CATEGORIES.some((c) => c.id === 'all')).toBe(true);
  });

  it('keeps all glossary content free of raw HTML, javascript URLs, and external network URLs', () => {
    const dangerousPattern = /<\s*(script|img|iframe|svg|a)\b|javascript:|https?:\/\//i;
    for (const entry of GLOSSARY_ENTRIES) {
      const combined = [
        entry.term,
        entry.abbreviation ?? '',
        entry.shortSummary,
        entry.details,
        entry.tradeOffs ?? '',
        ...entry.technicalNames,
        ...entry.aliases,
        ...(entry.ffmpegFlags ?? []),
      ].join('\n');
      expect(combined).not.toMatch(dangerousPattern);
    }

    expect(getGlossaryEntry('')).toBeUndefined();
    expect(getGlossaryEntry('does-not-exist')).toBeUndefined();
  });

  it('satisfies B-F01 technical accuracy requirements', () => {
    const quality = getGlossaryEntry('quality-metrics')!;
    expect(quality.details).toContain('Peak Signal-to-Noise Ratio');
    expect(quality.details).toContain('zero measured error');

    const trim = getGlossaryEntry('keyframe-stream-copy-trimming')!;
    expect(trim.shortSummary).toContain('at or before');
    expect(trim.details).not.toContain('nearest keyframe');
    expect(trim.details).toContain('frame boundaries');

    const lossy = getGlossaryEntry('lossy-vs-lossless')!;
    expect(lossy.details).toContain('WAV container');
    expect(lossy.details).toContain('not inherently a lossless codec');

    const crf = getGlossaryEntry('crf')!;
    expect(crf.details).toContain('-cq with -rc vbr');
    expect(crf.details).toContain('-global_quality');
    expect(crf.details).toContain('-rc cqp');
    expect(crf.details).toContain('-qp_i');
    expect(crf.details).toContain('-qp_p');

    const pixFmt = getGlossaryEntry('pixel-format')!;
    expect(pixFmt.details).toContain('does not create HDR');

    const twoPass = getGlossaryEntry('two-pass-encoding')!;
    expect(twoPass.tradeOffs).toContain('approximate estimate');
  });

  it('returns empty array for unmatched queries combined with category filters (B-F04)', () => {
    expect(searchGlossaryEntries('CRF', 'audio')).toEqual([]);
    expect(searchGlossaryEntries('nonexistent_xyz', 'video')).toEqual([]);
  });
});
