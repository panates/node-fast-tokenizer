import type { TokenCallback, Tokenizer, TokenizerOptions } from './types.js';

/**
 * Inputs shorter than this are scanned without the table of plain
 * characters: building the table costs more than it saves there.
 */
const PLAIN_TABLE_MIN_LENGTH = 256;

/**
 * Creates a lazy {@link Tokenizer} cursor over `input`. No scanning happens
 * until you call {@link Tokenizer.next}, iterate the tokenizer (`for...of`),
 * or call {@link Tokenizer.all} / {@link Tokenizer.join}.
 *
 * Each character is handled by the first rule that applies, in this order:
 *
 * 1. An escape character (see `escape`), anywhere in the input.
 * 2. A bracket, but only outside a quote. Inside a bracket pair, quote and
 *    delimiter characters are plain content.
 * 3. A quote character: inside a quote, only the one that opened it, which
 *    closes it; outside a quote, any of them, which opens one.
 * 4. A delimiter, outside brackets and quotes.
 * 5. Anything else is plain content.
 *
 * See {@link TokenizerOptions} for what each option controls.
 *
 * @param input - The string to tokenize. A falsy value (`undefined`, `null`,
 *   `''`) is treated as `''`; non-string values are coerced with `'' + input`.
 * @param options - See {@link TokenizerOptions}.
 * @returns A {@link Tokenizer} cursor over `input`.
 * @throws `TypeError` if `quotes` or the opening side of `brackets` contains
 *   an empty string.
 *
 * @example
 * ```ts
 * for (const token of tokenize('Hello world. This is mars')) {
 *   console.log(token); // Hello, world, This, is, mars
 * }
 * ```
 */
export function tokenize(input: string, options?: TokenizerOptions): Tokenizer {
  input = input ? '' + input : '';
  const len = input.length;
  const keepDelimiters: TokenCallback | undefined =
    options?.keepDelimiters == null
      ? undefined
      : typeof options?.keepDelimiters === 'function'
        ? options.keepDelimiters
        : () => !!options?.keepDelimiters;
  const keepQuotes: TokenCallback | undefined =
    options?.keepQuotes == null
      ? undefined
      : typeof options?.keepQuotes === 'function'
        ? options.keepQuotes
        : () => !!options?.keepQuotes;
  const keepBrackets: TokenCallback | undefined =
    options?.keepBrackets == null
      ? undefined
      : typeof options?.keepBrackets === 'function'
        ? options.keepBrackets
        : () => !!options?.keepBrackets;

  let delimiters =
    options?.delimiters != null
      ? options?.delimiters
      : tokenize.DEFAULT_DELIMITERS;
  if (delimiters instanceof RegExp) delimiters = statelessRegExp(delimiters);
  const quotes =
    options?.quotes == null || options?.quotes === false
      ? undefined
      : Array.isArray(options.quotes)
        ? options.quotes
        : tokenize.DEFAULT_QUOTES;
  if (quotes?.includes('')) {
    throw new TypeError('A quote can not be an empty string');
  }
  const quotesSingleChar = !!quotes && quotes.every(x => x.length === 1);

  const brackets =
    options?.brackets == null || options?.brackets === false
      ? undefined
      : typeof options?.brackets === 'object'
        ? options.brackets
        : tokenize.DEFAULT_BRACKETS;
  const bracketsL: string[] = [];
  const bracketsR: string[] = [];
  if (brackets) {
    for (const [l, r] of Object.entries(brackets)) {
      bracketsL.push(l);
      bracketsR.push(r);
    }
  }
  if (bracketsL.includes('')) {
    throw new TypeError('An opening bracket can not be an empty string');
  }
  const bracketsSingleChar =
    bracketsL.every(x => x.length === 1) &&
    bracketsR.every(x => x.length === 1);

  let isDelimiter: (char: string) => boolean;
  if (delimiters instanceof RegExp) isDelimiter = asciiCachedTest(delimiters);
  else {
    const delimiterChars = delimiters;
    isDelimiter = char =>
      typeof delimiterChars === 'string' && delimiterChars.includes(char);
  }

  const emptyTokens = !!options?.emptyTokens;
  let escapeFn: TokenCallback | undefined;
  if (options?.escape == null) {
    escapeFn = c => c === '\\';
  } else {
    const optionsEscape = options.escape;
    if (typeof optionsEscape === 'function') escapeFn = optionsEscape;
    else if (optionsEscape instanceof RegExp) {
      const escapeRegExp = statelessRegExp(optionsEscape);
      escapeFn = c => escapeRegExp.test(c);
    } else if (typeof optionsEscape === 'string' && optionsEscape) {
      escapeFn = c => c === optionsEscape;
    }
  }

  // For each ASCII code: 0 not looked up yet, 1 plain, 2 special. A plain
  // character can't start any rule, so `next()` steps over runs of them. An
  // escape callback has to see every character, and an empty closing bracket
  // matches everywhere, so neither can use the table.
  const plainTable =
    len >= PLAIN_TABLE_MIN_LENGTH &&
    typeof options?.escape !== 'function' &&
    !bracketsR.includes('')
      ? new Uint8Array(128)
      : undefined;
  const isPlain = (table: Uint8Array, code: number): boolean => {
    if (!table[code]) {
      const char = String.fromCharCode(code);
      const startsWithChar = (x: string) => x[0] === char;
      table[code] =
        escapeFn?.(char, 0, char) ||
        bracketsL.some(startsWithChar) ||
        bracketsR.some(startsWithChar) ||
        quotes?.some(startsWithChar) ||
        isDelimiter(char)
          ? 2
          : 1;
    }
    return table[code] === 1;
  };

  let index = 0;
  let curIndex = 0;
  let startIndex = 0;
  // Start of the run of input characters not yet copied into `token`.
  // Plain (unescaped, non-delimiter, non-bracket/quote) characters are left
  // in place in `input` and only sliced out in one shot in `flush()`,
  // instead of being appended one character at a time.
  let segStart = 0;
  let current = '';
  let token = '';
  let c = '';
  let bracketStack: number[] = [];
  let quoteString = '';
  // Set when (with `emptyTokens`) a delimiter is the last character of the
  // input: the empty token after it is still owed to the caller, but the
  // scan loop won't run again to produce it.
  let trailingEmpty = false;
  let iterator: IterableIterator<string> | undefined;

  const flush = (end: number) => {
    if (end > segStart) token += input.slice(segStart, end);
  };

  return {
    get input(): string {
      return input;
    },

    get curIndex() {
      return index - 1;
    },

    get startIndex() {
      return startIndex;
    },

    get current(): string {
      return current;
    },

    reset() {
      index = 0;
      curIndex = 0;
      startIndex = 0;
      segStart = 0;
      current = '';
      token = '';
      bracketStack = [];
      quoteString = '';
      trailingEmpty = false;
    },

    next() {
      startIndex = index;
      while (index < len) {
        if (plainTable) {
          let code: number;
          while (
            index < len &&
            (code = input.charCodeAt(index)) < 128 &&
            (plainTable[code] === 1 || isPlain(plainTable, code))
          ) {
            index++;
          }
          if (index >= len) break;
        }
        curIndex = index;
        c = input.charAt(index++);

        // Escaping
        if (escapeFn && escapeFn(c, curIndex, input)) {
          flush(curIndex);
          token += input.charAt(index);
          index++;
          segStart = index;
          continue;
        }

        // Brackets
        if (brackets && !quoteString) {
          let i = bracketsSingleChar
            ? bracketsL.indexOf(c)
            : bracketsL.findIndex(
                x => x === input.substring(curIndex, curIndex + x.length),
              );
          if (i >= 0) {
            bracketStack.push(i);
            flush(curIndex);
            if (
              bracketStack.length > 1 ||
              keepBrackets == null ||
              keepBrackets(bracketsL[i], curIndex, input)
            ) {
              token += bracketsL[i];
            }
            index = curIndex + bracketsL[i].length;
            segStart = index;
            continue;
          }
          if (bracketStack.length) {
            i = bracketsSingleChar
              ? bracketsR.indexOf(c)
              : bracketsR.findIndex(
                  x => x === input.substring(curIndex, curIndex + x.length),
                );
            if (i >= 0) {
              if (i !== bracketStack[bracketStack.length - 1]) {
                throw new SyntaxError('Closure of brackets was used invalid.');
              }
              bracketStack.pop();
              flush(curIndex);
              if (
                bracketStack.length ||
                keepBrackets == null ||
                keepBrackets(bracketsR[i], curIndex, input)
              ) {
                token += bracketsR[i];
              }
              index = curIndex + bracketsR[i].length;
              segStart = index;
              continue;
            }
          }
        }

        if (bracketStack.length) {
          continue;
        }

        // Quotes
        if (quotes) {
          const i = quotesSingleChar
            ? quotes.indexOf(c)
            : quotes.findIndex(
                x => x === input.substring(curIndex, curIndex + x.length),
              );
          if (i >= 0 && (!quoteString || quotes[i] === quoteString)) {
            const s = quotes[i];
            flush(curIndex);
            if (keepQuotes == null || keepQuotes(s, curIndex, input)) {
              token += s;
            }
            if (quoteString) quoteString = '';
            else quoteString = s;
            index = curIndex + s.length;
            segStart = index;
            continue;
          }
        }

        if (quoteString) {
          continue;
        }

        if (isDelimiter(c)) {
          flush(curIndex);
          current = token;
          segStart = index;
          token = keepDelimiters && keepDelimiters(c, curIndex, input) ? c : '';
          trailingEmpty = emptyTokens && index >= len && !token;
          if (current || emptyTokens) return current;
          continue;
        }
      }

      flush(index);
      segStart = index;
      if (bracketStack.length) {
        // Name the innermost bracket still open, not its index in `brackets`.
        const open = bracketsL[bracketStack.pop()!];
        throw new SyntaxError(`Bracket "${open}" is not closed`);
      }

      current = token;
      token = '';
      if (trailingEmpty) {
        trailingEmpty = false;
        return current;
      }
      return current || null;
    },

    all(): string[] {
      const arr: string[] = [];
      let x: string | null;
      while ((x = this.next()) != null) arr.push(x);
      return arr;
    },

    join(separator?: string): string {
      return this.all().join(separator || '');
    },

    [Symbol.iterator]() {
      const next = () => this.next();
      if (!iterator) {
        iterator = {
          next() {
            const value = next();
            return {
              done: value == null,
              value: value || '',
            };
          },
          [Symbol.iterator]() {
            return this;
          },
        };
      }
      return iterator;
    },
  };
}

/**
 * Returns `re` without its global and sticky flags. With either flag, a
 * regexp keeps state in `lastIndex`, which corrupts the per-character
 * `.test()` calls: every other match on consecutive characters is skipped.
 */
function statelessRegExp(re: RegExp): RegExp {
  return re.global || re.sticky
    ? new RegExp(re.source, re.flags.replace(/[gy]/g, ''))
    : re;
}

const asciiCaches = new WeakMap<RegExp, Uint8Array>();

/**
 * Returns a per-character test for `re` that remembers the results for ASCII
 * characters. The results are shared by every tokenizer that uses the same
 * `RegExp` object, and `re` must have no global or sticky flag.
 */
function asciiCachedTest(re: RegExp): (char: string) => boolean {
  let cache = asciiCaches.get(re);
  if (!cache) asciiCaches.set(re, (cache = new Uint8Array(128)));
  const results = cache;
  return char => {
    const code = char.charCodeAt(0);
    if (code > 127) return re.test(char);
    // 0 not tested yet, 1 no match, 2 match.
    if (!results[code]) results[code] = re.test(char) ? 2 : 1;
    return results[code] === 2;
  };
}

export namespace tokenize {
  /** Default `brackets` pairs used when `brackets: true` is passed. */
  export const DEFAULT_BRACKETS = { '[': ']', '(': ')' };
  /** Default `quotes` characters used when `quotes: true` is passed. */
  export const DEFAULT_QUOTES = ['"', "'", '`'];
  /** Default `delimiters`: any non-word character. */
  export const DEFAULT_DELIMITERS = /\W/;
}
