const { classifyPart } = require("./partClassClassifier");

function enrichRows(rows, columns) {
  return rows.map((row) => {
    const classification = classifyPart(row, columns);

    const updatedRow = { ...row };

    const isDoNotPlace = classification.partClass === "Other DO NOT PLACE";

    const install = isDoNotPlace ? false : true;
    const purchase = isDoNotPlace ? false : true;

    // Force quantity to 0 if classified as DO NOT PLACE
    if (isDoNotPlace) {
      if (columns.quantity) {
        updatedRow[columns.quantity] = 0;
      } else {
        updatedRow["Quantity"] = 0;
      }
    }

    return {
      ...updatedRow,
      "Part Class": classification.partClass,
      "Classification Reason": classification.reason,
      "Install": install,
      "Purchase": purchase,
      "No of Leads": ""
    };
  });
}

module.exports = {
  enrichRows
};