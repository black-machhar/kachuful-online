const quiet = process.env.NODE_ENV === 'test' || process.env.KACHUFUL_FAST === '1';
const out = lvl => (...a) => { if (!quiet || lvl === 'error') console[lvl === 'error' ? 'error' : 'log'](new Date().toISOString(), `[${lvl}]`, ...a); };
export const log = { info: out('info'), warn: out('warn'), error: out('error') };
