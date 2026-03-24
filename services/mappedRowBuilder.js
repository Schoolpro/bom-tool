function buildMappedRows(rows, selectedMappings) {
  const mappedRows = [];

  rows.forEach((row) => {
    const newRow = {};

    Object.keys(selectedMappings).forEach((originalHeader) => {
      const mappedRole = selectedMappings[originalHeader];

      if (!mappedRole) {
        return;
      }

      const value = row[originalHeader] ?? "";

      switch (mappedRole) {
        case "Line":
          newRow["Line"] = value;
          break;
        case "Quantity":
          newRow["Quantity"] = value;
          break;
        case "MPN":
          newRow["MPN"] = value;
          break;
        case "Customer MPN":
          newRow["Customer MPN"] = value;
          break;
        case "MPN Alt 1":
          newRow["MPN Alt 1"] = value;
          break;
        case "MPN Alt 2":
          newRow["MPN Alt 2"] = value;
          break;
        case "MPN Alt 3":
          newRow["MPN Alt 3"] = value;
          break;
        case "MPN Alt 4":
          newRow["MPN Alt 4"] = value;
          break;
        case "MPN Alt 5":
          newRow["MPN Alt 5"] = value;
          break;
        case "MPN Alt 6":
          newRow["MPN Alt 6"] = value;
          break;
        case "MPN Alt 7":
          newRow["MPN Alt 7"] = value;
          break;
        case "Description":
          newRow["Description"] = value;
          break;
        case "Description Alt 1":
          newRow["Description Alt 1"] = value;
          break;
        case "Description Alt 2":
          newRow["Description Alt 2"] = value;
          break;
        case "Description Alt 3":
          newRow["Description Alt 3"] = value;
          break;
        case "Manufacturer":
          newRow["Manufacturer"] = value;
          break;
        case "Manufacturer Alt 1":
          newRow["Manufacturer Alt 1"] = value;
          break;
        case "Manufacturer Alt 2":
          newRow["Manufacturer Alt 2"] = value;
          break;
        case "Manufacturer Alt 3":
          newRow["Manufacturer Alt 3"] = value;
          break;
        case "Designator":
          newRow["Designator"] = value;
          break;
        case "LIBREF":
          newRow["LIBREF"] = value;
          break;
        case "Footprint":
          newRow["Footprint"] = value;
          break;
        case "BOM Notes":
          newRow["BOM Notes"] = value;
          break;
        case "Comments":
          newRow["Comments"] = value;
          break;
      }
    });

    mappedRows.push(newRow);
  });

  return mappedRows;
}

module.exports = {
  buildMappedRows
};