function getStrongPcbText(row, columns) {
  const valuesToCheck = [
    columns.mpn ? row[columns.mpn] : "",
    columns.libref ? row[columns.libref] : "",
    columns.footprint ? row[columns.footprint] : "",
    row["Part Class"] || ""
  ];

  return valuesToCheck.join(" ").toUpperCase();
}

function getWeakPcbText(row, columns) {
  const valuesToCheck = [
    columns.description ? row[columns.description] : "",
    columns.bomNotes ? row[columns.bomNotes] : "",
    columns.comments ? row[columns.comments] : "",
    columns.designator ? row[columns.designator] : ""
  ];

  return valuesToCheck.join(" ").toUpperCase();
}

function createAdditionalRow(itemName, partClass, columns) {
  const newRow = {};

  if (columns.line) newRow[columns.line] = "";
  if (columns.quantity) newRow[columns.quantity] = 1;
  if (columns.manufacturer) newRow[columns.manufacturer] = "";
  if (columns.designator) newRow[columns.designator] = itemName;
  if (columns.libref) newRow[columns.libref] = "";
  if (columns.description) newRow[columns.description] = itemName;
  if (columns.mpn) newRow[columns.mpn] = itemName;
  if (columns.bomNotes) newRow[columns.bomNotes] = "";
  if (columns.comments) newRow[columns.comments] = "";
  if (columns.footprint) newRow[columns.footprint] = "";

  newRow["Part Class"] = partClass;
  newRow["Classification Reason"] = "Added automatically as production support item";
  newRow["Install"] = false;
  newRow["Purchase"] = false;
  newRow["No of Leads"] = "";
  newRow["__isAddedRow"] = true;

  return newRow;
}

function addAdditionalRows(rows, columns) {
  const updatedRows = [...rows];

   const allText = rows.map((row) => {
    const valuesToCheck = [
      columns.description ? row[columns.description] : "",
      columns.mpn ? row[columns.mpn] : "",
      columns.designator ? row[columns.designator] : "",
      columns.libref ? row[columns.libref] : "",
      columns.bomNotes ? row[columns.bomNotes] : "",
      columns.comments ? row[columns.comments] : "",
      columns.footprint ? row[columns.footprint] : "",
      row["Part Class"] || ""
    ];

    return valuesToCheck.join(" ").toUpperCase();
  });

  const strongPcbTexts = rows.map((row) => getStrongPcbText(row, columns));

  const hasPCB = strongPcbTexts.some((text) =>
    text.includes("PCB") || text.includes("PCBA")
  );

  const hasTopStencil = allText.some((text) => text.includes("TOP-STENCIL") || text.includes("TOP STENCIL"));
  const hasBottomStencil = allText.some((text) => text.includes("BOTTOM-STENCIL") || text.includes("BOTTOM STENCIL"));
  const hasSolderPaste = allText.some((text) => text.includes("SOLDER PASTE"));
  const hasSolderWire = allText.some((text) => text.includes("SOLDER-WIRE") || text.includes("SOLDER WIRE"));
  const hasESDBag = allText.some((text) => text.includes("ESD-BAG") || text.includes("ESD BAG"));
  const hasBoxes = allText.some((text) => text.includes("BOXES") || text.includes("BOX"));
  if (!hasPCB) {
    updatedRows.push(createAdditionalRow("PCB", "PCB PCB", columns));
  }

  if (!hasTopStencil) {
    updatedRows.push(createAdditionalRow("Top-Stencil", "Stencil Stencil", columns));
  }

  if (!hasBottomStencil) {
    updatedRows.push(createAdditionalRow("Bottom-Stencil", "Stencil Stencil", columns));
  }

if (!hasSolderPaste) {
  updatedRows.push(createAdditionalRow("Solder Paste", "Other Other", columns));
}

if (!hasSolderWire) {
  updatedRows.push(createAdditionalRow("Solder-Wire", "Other Other", columns));
}

if (!hasESDBag) {
  updatedRows.push(createAdditionalRow("ESD-Bag", "Other Other", columns));
}

if (!hasBoxes) {
  updatedRows.push(createAdditionalRow("Boxes", "Other Other", columns));
}

  return updatedRows;
}

module.exports = {
  addAdditionalRows
};