const NEEDS_QUOTES = /[\t\n\r"]/;

export function serializeTsv(rows: readonly (readonly string[])[]): string {
  // CRLF between rows, no trailing break: that is what Excel writes, and a
  // trailing break adds an empty line when pasted into a plain text field.
  return rows.map(serializeRow).join("\r\n");
}

function serializeRow(row: readonly string[]) {
  // A row holding one empty cell would otherwise serialize to nothing and
  // disappear when parsed back.
  if (row.length === 1 && row[0] === "") return '""';
  return row.map(quoteField).join("\t");
}

function quoteField(value: string) {
  return NEEDS_QUOTES.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

const enum State {
  FieldStart,
  Unquoted,
  Quoted,
  QuoteInQuoted,
}

/**
 * Parse TSV as Excel and Google Sheets write it. Quoted fields may contain
 * tabs, line breaks and doubled quotes, so this walks characters rather than
 * splitting on line breaks.
 *
 * Accepts \r\n, \n and lone \r as row separators. A single trailing row
 * separator does not produce an empty last row. A quote that appears in the
 * middle of an unquoted field is kept as a literal character, as Excel does.
 */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let state = State.FieldStart;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;

    if (state === State.Quoted) {
      if (ch === '"') state = State.QuoteInQuoted;
      else field += ch;
      continue;
    }

    if (state === State.QuoteInQuoted) {
      if (ch === '"') {
        field += '"';
        state = State.Quoted;
        continue;
      }
      // The quote closed the field. Fall through and treat `ch` as if it
      // followed an unquoted value.
      state = State.Unquoted;
    }

    if (ch === "\t") {
      endField();
      state = State.FieldStart;
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      endRow();
      state = State.FieldStart;
    } else if (ch === '"' && state === State.FieldStart) {
      state = State.Quoted;
    } else {
      field += ch;
      state = State.Unquoted;
    }
  }

  // An unterminated quote keeps what it collected; losing the user's paste
  // is worse than being lenient about malformed input.
  if (state !== State.FieldStart || row.length > 0) endRow();
  return rows;
}
