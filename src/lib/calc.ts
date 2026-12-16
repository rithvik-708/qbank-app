/** Arithmetic for the on-screen calculator: + - × ÷ ^ ( ) % √ and unary minus. No eval. */
export function evaluate(input: string): number {
  const src = input.replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  let i = 0;
  const peek = () => src[i];
  const eat = (c: string) => (src[i] === c ? (i++, true) : false);

  function number(): number {
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
    if (!m) throw new Error("Syntax error");
    i += m[0].length;
    return parseFloat(m[0]);
  }
  function primary(): number {
    if (eat("(")) {
      const v = expr();
      if (!eat(")")) throw new Error("Missing )");
      return v;
    }
    if (eat("√")) {
      const v = unary();
      if (v < 0) throw new Error("√ of a negative");
      return Math.sqrt(v);
    }
    return number();
  }
  function postfix(): number {
    let v = primary();
    while (peek() === "%") {
      i++;
      v /= 100;
    }
    return v;
  }
  function power(): number {
    const base = postfix();
    return eat("^") ? Math.pow(base, unary()) : base;
  }
  function unary(): number {
    if (eat("-")) return -unary();
    if (eat("+")) return unary();
    return power();
  }
  function term(): number {
    let v = unary();
    for (;;) {
      if (eat("*")) v *= unary();
      else if (eat("/")) {
        const d = unary();
        if (d === 0) throw new Error("Divide by zero");
        v /= d;
      } else return v;
    }
  }
  function expr(): number {
    let v = term();
    for (;;) {
      if (eat("+")) v += term();
      else if (eat("-")) v -= term();
      else return v;
    }
  }

  if (!src) return 0;
  const v = expr();
  if (i !== src.length) throw new Error("Syntax error");
  if (!Number.isFinite(v)) throw new Error("Out of range");
  return v;
}

export function formatNumber(v: number): string {
  return String(Number(v.toPrecision(12)));
}
