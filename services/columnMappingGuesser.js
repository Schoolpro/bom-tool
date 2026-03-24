function normalizeHeader(header) {
  return String(header).toLowerCase().trim();
}

function guessColumnRole(header) {
  const h = normalizeHeader(header);

  if (["line", "item", "item no", "item number", "line item"].includes(h)) {
    return "Line";
  }

  if (["qty", "quantity", "qty per"].includes(h)) {
    return "Quantity";
  }

  if (
    ["mpn", "mfr pn", "manufacturer part number", "mfr part number", "manufacturer pn"].includes(h)
  ) {
    return "MPN";
  }

  if (["mpn1", "mpn 1", "mfr pn 1", "manufacturer pn 1"].includes(h)) {
    return "MPN Alt 1";
  }

  if (["mpn2", "mpn 2", "mfr pn 2", "manufacturer pn 2"].includes(h)) {
    return "MPN Alt 2";
  }

  if (["mpn3", "mpn 3", "mfr pn 3", "manufacturer pn 3"].includes(h)) {
    return "MPN Alt 3";
  }

  if (["description", "desc", "part description", "detailed description"].includes(h)) {
    return "Description";
  }

  if (["description 1", "desc 1", "part description 1"].includes(h)) {
    return "Description Alt 1";
  }

  if (["description 2", "desc 2", "part description 2"].includes(h)) {
    return "Description Alt 2";
  }

  if (["manufacturer", "mfr"].includes(h)) {
    return "Manufacturer";
  }

  if (["manufacturer 1", "mfr 1"].includes(h)) {
    return "Manufacturer Alt 1";
  }

  if (["manufacturer 2", "mfr 2"].includes(h)) {
    return "Manufacturer Alt 2";
  }

  if (
    ["designator", "designators", "reference designator", "reference designators", "ref des", "refdes", "ref. des."].includes(h)
  ) {
    return "Designator";
  }

  if (["libref", "lib ref"].includes(h)) {
    return "LIBREF";
  }

  if (["footprint", "package", "land pattern"].includes(h)) {
    return "Footprint";
  }

  if (["bom notes", "notes", "remark", "remarks"].includes(h)) {
    return "BOM Notes";
  }

  if (["comments", "comment"].includes(h)) {
    return "Comments";
  }

  return "";
}

function buildSuggestedMappings(headers) {
  const result = {};

  headers.forEach((header) => {
    result[header] = guessColumnRole(header);
  });

  return result;
}

module.exports = {
  buildSuggestedMappings
};