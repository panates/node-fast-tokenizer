import { expect } from 'expect';
import { tokenize } from '../src/index.js';

describe('Tokenizer', () => {
  describe('tokenize', () => {
    it('Should iterate tokens', () => {
      const tokenizer = tokenize(' /Hello world. This is mars');
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world');
      expect(tokenizer.next()).toStrictEqual('This');
      expect(tokenizer.next()).toStrictEqual('is');
      expect(tokenizer.next()).toStrictEqual('mars');
    });

    it('Should iterate empty tokens if emptyTokens=true', () => {
      const tokenizer = tokenize(' /Hello world. This is mars', {
        emptyTokens: true,
      });
      expect(tokenizer.next()).toStrictEqual('');
      expect(tokenizer.next()).toStrictEqual('');
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world');
      expect(tokenizer.next()).toStrictEqual('');
      expect(tokenizer.next()).toStrictEqual('This');
      expect(tokenizer.next()).toStrictEqual('is');
      expect(tokenizer.next()).toStrictEqual('mars');
    });

    it('Should return a trailing empty token if emptyTokens=true', () => {
      const tokenizer = tokenize('a,', { delimiters: ',', emptyTokens: true });
      expect(tokenizer.next()).toStrictEqual('a');
      expect(tokenizer.next()).toStrictEqual('');
      expect(tokenizer.next()).toStrictEqual(null);
      expect(tokenizer.next()).toStrictEqual(null);
      tokenizer.reset();
      expect(tokenizer.all()).toStrictEqual(['a', '']);
    });

    it('Should not return a trailing empty token if emptyTokens=false', () => {
      const tokenizer = tokenize('a,', { delimiters: ',' });
      expect(tokenizer.all()).toStrictEqual(['a']);
    });

    it('Should not add an empty token after a kept trailing delimiter', () => {
      const tokenizer = tokenize('a,', {
        delimiters: ',',
        emptyTokens: true,
        keepDelimiters: true,
      });
      expect(tokenizer.all()).toStrictEqual(['a', ',']);
    });

    it('Should iterate tokens and delimiters if keepDelimiters=true', () => {
      const tokenizer = tokenize('/Hello world. This is mars', {
        keepDelimiters: true,
      });
      expect(tokenizer.next()).toStrictEqual('/Hello');
      expect(tokenizer.next()).toStrictEqual(' world');
      expect(tokenizer.next()).toStrictEqual('.');
      expect(tokenizer.next()).toStrictEqual(' This');
      expect(tokenizer.next()).toStrictEqual(' is');
      expect(tokenizer.next()).toStrictEqual(' mars');
    });

    it('Should iterate tokens and delimiters if keepDelimiters=function', () => {
      const tokenizer = tokenize('/Hello world. This is mars', {
        keepDelimiters: c => c === ' ',
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual(' world');
      expect(tokenizer.next()).toStrictEqual(' This');
      expect(tokenizer.next()).toStrictEqual(' is');
      expect(tokenizer.next()).toStrictEqual(' mars');
    });

    it('Should set token delimiters', () => {
      const tokenizer = tokenize('Hello world. This is mars', {
        delimiters: '.',
      });
      expect(tokenizer.next()).toStrictEqual('Hello world');
      expect(tokenizer.next()).toStrictEqual(' This is mars');
    });

    it('Should set token delimiters (RegExp)', () => {
      const tokenizer = tokenize('One1Two2Three3', { delimiters: /\d/ });
      expect(tokenizer.next()).toStrictEqual('One');
      expect(tokenizer.next()).toStrictEqual('Two');
      expect(tokenizer.next()).toStrictEqual('Three');
    });

    it('Should return all chars in quotes as token', () => {
      const tokenizer = tokenize('Hello "world." `This is mars`', {
        quotes: true,
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('"world."');
      expect(tokenizer.next()).toStrictEqual('`This is mars`');
    });

    it('Should not keep quote characters if keepQuotes=false', () => {
      const tokenizer = tokenize('Hello "world." `This is mars`', {
        quotes: true,
        keepQuotes: false,
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world.');
      expect(tokenizer.next()).toStrictEqual('This is mars');
    });

    it('Should keep quote characters if keepQuotes=function', () => {
      const tokenizer = tokenize('Hello "world." `This is mars`', {
        quotes: true,
        keepQuotes: c => c === '`',
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world.');
      expect(tokenizer.next()).toStrictEqual('`This is mars`');
    });

    it('Should set quote characters', () => {
      const tokenizer = tokenize('Hello "world." `This is mars`', {
        delimiters: ' ',
        quotes: ['`'],
        keepQuotes: false,
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('"world."');
      expect(tokenizer.next()).toStrictEqual('This is mars');
    });

    it('Should set multi-character quote strings', () => {
      const tokenizer = tokenize("a '''b c''' d", {
        delimiters: ' ',
        quotes: ["'''"],
      });
      expect(tokenizer.all()).toStrictEqual(['a', "'''b c'''", 'd']);
    });

    it('Should return all chars in brackets as token', () => {
      const tokenizer = tokenize('Hello (world. [This is] mars)', {
        brackets: true,
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('(world. [This is] mars)');
    });

    it('Should se custom brackets ', () => {
      const tokenizer = tokenize('Hello $(world. $[This is]$ mars)$', {
        brackets: {
          '$(': ')$',
          '$[': ']$',
        },
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('$(world. $[This is]$ mars)$');
    });

    it('Should throw if a closing bracket does not match the open one', () => {
      const tokenizer = tokenize('a (b] c', { brackets: true });
      expect(tokenizer.next()).toStrictEqual('a');
      expect(() => tokenizer.next()).toThrow(
        new SyntaxError('Closure of brackets was used invalid.'),
      );
    });

    it('Should throw if the input ends with an unclosed bracket', () => {
      const tokenizer = tokenize('a (b c', { brackets: true });
      expect(tokenizer.next()).toStrictEqual('a');
      expect(() => tokenizer.next()).toThrow(
        new SyntaxError('Bracket "(" is not closed'),
      );
    });

    it('Should name the innermost unclosed bracket, multi-character ones too', () => {
      const tokenizer = tokenize('a $(b [c', {
        brackets: { '$(': ')$', '[': ']' },
      });
      expect(tokenizer.next()).toStrictEqual('a');
      expect(() => tokenizer.next()).toThrow(
        new SyntaxError('Bracket "[" is not closed'),
      );
      expect(() =>
        tokenize('$(b', { brackets: { '$(': ')$' } }).next(),
      ).toThrow(new SyntaxError('Bracket "$(" is not closed'));
    });

    it('Should keep bracket characters if keepBrackets=false', () => {
      const tokenizer = tokenize('Hello (world. [This is] mars)', {
        brackets: true,
        keepBrackets: false,
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world. [This is] mars');
    });

    it('Should keep bracket characters if keepBrackets=function', () => {
      const tokenizer = tokenize('Hello (world. [This is] mars)', {
        brackets: true,
        keepBrackets: c => c === '[' || c === ']',
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world. [This is] mars');
    });

    it('Should escape', () => {
      const tokenizer = tokenize('Hello\\ world. This is mars');
      expect(tokenizer.next()).toStrictEqual('Hello world');
      expect(tokenizer.next()).toStrictEqual('This');
      expect(tokenizer.next()).toStrictEqual('is');
      expect(tokenizer.next()).toStrictEqual('mars');
    });

    it('Should set escape char', () => {
      const tokenizer = tokenize('Hello\\;world;#;This;is;mars', {
        escape: '#',
        delimiters: ';',
      });
      expect(tokenizer.next()).toStrictEqual('Hello\\');
      expect(tokenizer.next()).toStrictEqual('world');
      expect(tokenizer.next()).toStrictEqual(';This');
      expect(tokenizer.next()).toStrictEqual('is');
      expect(tokenizer.next()).toStrictEqual('mars');
    });

    it('Should not escape if "escape" options set to empty char', () => {
      const tokenizer = tokenize('Hello\\ world. This is mars', { escape: '' });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world');
      expect(tokenizer.next()).toStrictEqual('This');
      expect(tokenizer.next()).toStrictEqual('is');
      expect(tokenizer.next()).toStrictEqual('mars');
    });

    it('Should not escape if "escape" options set to false', () => {
      const tokenizer = tokenize('Hello\\ world. This is mars', {
        escape: false,
      });
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world');
      expect(tokenizer.next()).toStrictEqual('This');
      expect(tokenizer.next()).toStrictEqual('is');
      expect(tokenizer.next()).toStrictEqual('mars');
    });

    it('Should escape using RegExp', () => {
      const tokenizer = tokenize('Hello# world. This is mars', {
        escape: /[#]/,
      });
      expect(tokenizer.next()).toStrictEqual('Hello world');
      expect(tokenizer.next()).toStrictEqual('This');
      expect(tokenizer.next()).toStrictEqual('is');
      expect(tokenizer.next()).toStrictEqual('mars');
    });

    it('Should escape using function', () => {
      const tokenizer = tokenize("John''s place", {
        quotes: true,
        escape: (current, index, input) =>
          current === "'" && input[index + current.length] === "'",
      });
      expect(tokenizer.next()).toStrictEqual("John's");
      expect(tokenizer.next()).toStrictEqual('place');
    });

    it('Should implement IterableIterator', () => {
      const tokenizer = tokenize('Hello world. This is mars');
      const arr = ['Hello', 'world', 'This', 'is', 'mars'];
      for (const s of tokenizer) {
        expect(s).toStrictEqual(arr.shift());
      }
    });

    it('Should return the same iterator from the iterator itself', () => {
      const tokenizer = tokenize('Hello world');
      const iterator = tokenizer[Symbol.iterator]();
      expect(iterator[Symbol.iterator]()).toBe(iterator);
      expect([...iterator]).toStrictEqual(['Hello', 'world']);
    });

    it('Should join all tokens into a string', () => {
      const tokenizer = tokenize('Hello world. This is mars');
      expect(tokenizer.join(' ')).toStrictEqual('Hello world This is mars');
      tokenizer.reset();
      expect(tokenizer.join()).toStrictEqual('HelloworldThisismars');
    });

    it('Should expose the input coerced to a string', () => {
      expect(tokenize('Hello world').input).toStrictEqual('Hello world');
      expect(tokenize(undefined as unknown as string).input).toStrictEqual('');
      expect(tokenize(42 as unknown as string).input).toStrictEqual('42');
    });

    it('Should return all tokens as string array', () => {
      const tokens = tokenize(' /Hello world. This is mars').all();
      expect(tokens).toStrictEqual(['Hello', 'world', 'This', 'is', 'mars']);
    });

    it('Should return one token if no delimiters exists', () => {
      const tokenizer = tokenize('Hello');
      expect(tokenizer.next()).toStrictEqual('Hello');
    });

    it('Should get current token', () => {
      const tokenizer = tokenize('Hello world. This is mars');
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.current).toStrictEqual('Hello');
    });

    it('Should get current index and start index of current token', () => {
      const tokenizer = tokenize('Hello world. This is mars');
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world');
      expect(tokenizer.current).toStrictEqual('world');
      expect(tokenizer.startIndex).toStrictEqual(6);
      expect(tokenizer.curIndex).toStrictEqual(11);
    });

    it('Should reset', () => {
      const tokenizer = tokenize('Hello world. This is mars');
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world');
      tokenizer.reset();
      expect(tokenizer.next()).toStrictEqual('Hello');
      expect(tokenizer.next()).toStrictEqual('world');
    });

    it('Should tokenize json', () => {
      const tokenizer = tokenize('{ a:1, b: { c: "{a:1}" }}', {
        brackets: {
          '{': '}',
        },
        quotes: ['"'],
        keepBrackets: true,
        keepQuotes: true,
        escape: '\\',
      });
      expect(tokenizer.next()).toStrictEqual('{ a:1, b: { c: "{a:1}" }}');
    });
  });

  describe('Empty quote and bracket strings', () => {
    it('Should throw if a quote is an empty string', () => {
      expect(() => tokenize('a b', { quotes: ['"', ''] })).toThrow(
        new TypeError('A quote can not be an empty string'),
      );
    });

    it('Should throw if an opening bracket is an empty string', () => {
      expect(() => tokenize('a b', { brackets: { '': ')' } })).toThrow(
        new TypeError('An opening bracket can not be an empty string'),
      );
    });
  });

  describe('Long input', () => {
    // Long enough for the table of plain characters to be used.
    const repeat = (s: string) => s.repeat(100);
    const times = (x: string[]) => Array(100).fill(x).flat();

    it('Should split long input the same way as short input', () => {
      for (const s of ['Hello world. ', 'ab\\ c, d', 'ğü şı,x_1 😀 ']) {
        const long = repeat(`${s}|`);
        const short = tokenize(`${s}|`).all();
        expect(tokenize(long).all()).toStrictEqual(times(short));
      }
    });

    it('Should apply quotes and brackets in long input', () => {
      expect(
        tokenize(repeat(`a,"b,c",(d,[e]),`), {
          delimiters: ',',
          quotes: true,
          brackets: true,
          keepQuotes: false,
        }).all(),
      ).toStrictEqual(times(['a', 'b,c', '(d,[e])']));
    });

    it('Should apply multi-character quotes and brackets in long input', () => {
      expect(
        tokenize(repeat(`'x '''a b''' $(c d)$ `), {
          delimiters: ' ',
          quotes: ["'''"],
          brackets: { '$(': ')$' },
        }).all(),
      ).toStrictEqual(times(["'x", "'''a b'''", '$(c d)$']));
    });

    it('Should call an escape callback for every character', () => {
      const input = repeat('abc ');
      let calls = 0;
      tokenize(input, { escape: () => ++calls < 0 }).all();
      expect(calls).toStrictEqual(input.length);
    });

    it('Should return a last token that ends with plain characters', () => {
      const tokenizer = tokenize(`${repeat('ab ')}end`);
      const tokens = tokenizer.all();
      expect(tokens[tokens.length - 1]).toStrictEqual('end');
      expect(tokenizer.curIndex).toStrictEqual(302);
    });
  });

  describe('Known issues', () => {
    it('Should not treat bracket characters inside a quoted string as structural brackets', () => {
      const tokenizer = tokenize('"a(b" rest', {
        quotes: true,
        brackets: true,
      });
      expect(tokenizer.all()).toStrictEqual(['"a(b"', 'rest']);
    });

    it('Should only close a quote with the matching quote character', () => {
      const tokenizer = tokenize(`"it's a test" done`, {
        quotes: true,
        keepQuotes: false,
      });
      expect(tokenizer.all()).toStrictEqual(["it's a test", 'done']);
    });

    it('Should not be affected by global/sticky flags on a RegExp delimiter', () => {
      const tokenizer = tokenize('a11b22c', {
        delimiters: /\d/g,
        emptyTokens: true,
      });
      expect(tokenizer.all()).toStrictEqual(['a', '', 'b', '', 'c']);
    });

    it('Should not be affected by global/sticky flags on a RegExp escape', () => {
      expect(tokenize('a\\b\\c', { escape: /\\/g }).all()).toStrictEqual([
        'abc',
      ]);
      expect(tokenize('a\\b\\c', { escape: /\\/y }).all()).toStrictEqual([
        'abc',
      ]);
    });
  });
});
