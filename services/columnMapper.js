function normalizeHeader(header) {
  return String(header).toLowerCase().trim();
}

function findColumnName(headers, possibleNames) {
  return headers.find((header) =>
    possibleNames.includes(normalizeHeader(header))
  );
}

function mapColumns(rows) {
  if (!rows || rows.length === 0) {
    return {};
  }

  const headers = Object.keys(rows[0]);

  return {
    line: findColumnName(headers, [
      "line",
      "item",
      "line item",
      "line number",
      "item no",
      "item number"
    ]),
    quantity: findColumnName(headers, [
      "quantity",
      "qty",
      "qty per"
    ]),
    description: findColumnName(headers, [
      "description",
      "part description",
      "desc",
      "detailed description"
    ]),
    designator: findColumnName(headers, [
      "designator",
      "designators",
      "reference designator",
      "reference designators",
      "ref des",
      "refdes",
      "ref. des."
    ]),
    libref: findColumnName(headers, [
      "libref",
      "lib ref"
    ]),
    mpn: findColumnName(headers, [
      "mpn",
      "manufacturer part number",
      "mfr part number",
      "mfr pn",
      "part number",
      "customer part number"
    ]),
    manufacturer: findColumnName(headers, [
      "manufacturer",
      "mfr"
    ]),
    bomNotes: findColumnName(headers, [
      "bom notes",
      "notes",
      "remark",
      "remarks"
    ]),
    comments: findColumnName(headers, [
      "comments",
      "comment"
    ]),
    footprint: findColumnName(headers, [
      "footprint",
      "package",
      "land pattern"
    ])
  };
}

module.exports = {
  mapColumns
};