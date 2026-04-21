const { classifyPart } = require("./partClassClassifier");

function enrichRows(rows, columns) {
  return rows.map((row) => {
    const updatedRow = { ...row };

    if (updatedRow.__isAddedRow) {
      return {
        ...updatedRow,
        "Part Class": updatedRow["Part Class"] || "Other Other",
        "Classification Reason":
          updatedRow["Classification Reason"] || "System-added support row",
        "Install":
          updatedRow["Install"] !== undefined ? updatedRow["Install"] : false,
        "Purchase":
          updatedRow["Purchase"] !== undefined ? updatedRow["Purchase"] : false,
        "No of Leads":
          updatedRow["No of Leads"] !== undefined ? updatedRow["No of Leads"] : ""
      };
    }

    const classification = classifyPart(updatedRow, columns);

    const isDoNotPlace = classification.partClass === "Other DO NOT PLACE";

    const install = isDoNotPlace ? false : true;
    const purchase = isDoNotPlace ? false : true;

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
      "No of Leads":
        updatedRow["No of Leads"] !== undefined ? updatedRow["No of Leads"] : ""
    };
  });
}

module.exports = {
  enrichRows
};