function splitMpnCell(value) {
  const text = String(value || "").trim();

  if (!text) {
    return [];
  }

  return text
    .split(/\s+or\s+|,/i)
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

function getEntrySets(row) {
  const sets = [];

  const addSet = (mpnKey, descriptionKey, manufacturerKey) => {
    const mpns = splitMpnCell(row[mpnKey]);

    mpns.forEach((mpn) => {
      sets.push({
        mpn,
        description: row[descriptionKey] ?? "",
        manufacturer: row[manufacturerKey] ?? ""
      });
    });
  };

  addSet("MPN", "Description", "Manufacturer");
  addSet("MPN Alt 1", "Description Alt 1", "Manufacturer Alt 1");
  addSet("MPN Alt 2", "Description Alt 2", "Manufacturer Alt 2");
  addSet("MPN Alt 3", "Description Alt 3", "Manufacturer Alt 3");
  addSet("MPN Alt 4", "Description Alt 4", "Manufacturer Alt 4");
  addSet("MPN Alt 5", "Description Alt 5", "Manufacturer Alt 5");
  addSet("MPN Alt 6", "Description Alt 6", "Manufacturer Alt 6");
  addSet("MPN Alt 7", "Description Alt 7", "Manufacturer Alt 7");

  const uniqueSets = [];
  const seen = new Set();

  sets.forEach((item) => {
    const key = `${item.mpn}|||${item.description}|||${item.manufacturer}`;
    if (!seen.has(key) && item.mpn.trim() !== "") {
      seen.add(key);
      uniqueSets.push(item);
    }
  });

  return uniqueSets;
}

function expandAlternateMpns(rows) {
  const expandedRows = [];

  rows.forEach((row) => {
    const entrySets = getEntrySets(row);

    if (entrySets.length <= 1) {
      const cleanRow = { ...row };
      const first = entrySets[0];

      if (first) {
        cleanRow["MPN"] = first.mpn;
        if (first.description) cleanRow["Description"] = first.description;
        if (first.manufacturer) cleanRow["Manufacturer"] = first.manufacturer;
      } else {
        cleanRow["MPN"] = row["MPN"] || "";
      }

      delete cleanRow["MPN Alt 1"];
      delete cleanRow["MPN Alt 2"];
      delete cleanRow["MPN Alt 3"];
      delete cleanRow["MPN Alt 4"];
      delete cleanRow["MPN Alt 5"];
      delete cleanRow["MPN Alt 6"];
      delete cleanRow["MPN Alt 7"];

      delete cleanRow["Description Alt 1"];
      delete cleanRow["Description Alt 2"];
      delete cleanRow["Description Alt 3"];
      delete cleanRow["Description Alt 4"];
      delete cleanRow["Description Alt 5"];
      delete cleanRow["Description Alt 6"];
      delete cleanRow["Description Alt 7"];

      delete cleanRow["Manufacturer Alt 1"];
      delete cleanRow["Manufacturer Alt 2"];
      delete cleanRow["Manufacturer Alt 3"];
      delete cleanRow["Manufacturer Alt 4"];
      delete cleanRow["Manufacturer Alt 5"];
      delete cleanRow["Manufacturer Alt 6"];
      delete cleanRow["Manufacturer Alt 7"];

      expandedRows.push(cleanRow);
      return;
    }

    entrySets.forEach((entry) => {
      const clonedRow = { ...row };

      clonedRow["MPN"] = entry.mpn;
      if (entry.description) clonedRow["Description"] = entry.description;
      if (entry.manufacturer) clonedRow["Manufacturer"] = entry.manufacturer;

      delete clonedRow["MPN Alt 1"];
      delete clonedRow["MPN Alt 2"];
      delete clonedRow["MPN Alt 3"];
      delete clonedRow["MPN Alt 4"];
      delete clonedRow["MPN Alt 5"];
      delete clonedRow["MPN Alt 6"];
      delete clonedRow["MPN Alt 7"];

      delete clonedRow["Description Alt 1"];
      delete clonedRow["Description Alt 2"];
      delete clonedRow["Description Alt 3"];
      delete clonedRow["Description Alt 4"];
      delete clonedRow["Description Alt 5"];
      delete clonedRow["Description Alt 6"];
      delete clonedRow["Description Alt 7"];

      delete clonedRow["Manufacturer Alt 1"];
      delete clonedRow["Manufacturer Alt 2"];
      delete clonedRow["Manufacturer Alt 3"];
      delete clonedRow["Manufacturer Alt 4"];
      delete clonedRow["Manufacturer Alt 5"];
      delete clonedRow["Manufacturer Alt 6"];
      delete clonedRow["Manufacturer Alt 7"];

      expandedRows.push(clonedRow);
    });
  });

  return expandedRows;
}

module.exports = {
  expandAlternateMpns
};