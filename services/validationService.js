function parseQty(value) {
  const text = String(value ?? "").trim();
  if (text === "") return null;

  const num = Number(text);
  return Number.isFinite(num) ? num : null;
}

function expandDesignatorToken(token, lastPrefix = "") {
  const cleanToken = String(token || "").trim();

  if (!cleanToken) {
    return { items: [], prefix: lastPrefix };
  }

  const fullRangeMatch = cleanToken.match(/^([A-Za-z]+)(\d+)\s*-\s*([A-Za-z]+)?(\d+)$/);

  if (fullRangeMatch) {
    const startPrefix = fullRangeMatch[1];
    const startNum = Number(fullRangeMatch[2]);
    const endPrefix = fullRangeMatch[3] || startPrefix;
    const endNum = Number(fullRangeMatch[4]);

    if (startPrefix !== endPrefix || !Number.isFinite(startNum) || !Number.isFinite(endNum) || endNum < startNum) {
      return { items: [cleanToken], prefix: startPrefix };
    }

    const results = [];
    for (let i = startNum; i <= endNum; i++) {
      results.push(`${startPrefix}${i}`);
    }

    return { items: results, prefix: startPrefix };
  }

  const inheritedRangeMatch = cleanToken.match(/^(\d+)\s*-\s*(\d+)$/);

  if (inheritedRangeMatch && lastPrefix) {
    const startNum = Number(inheritedRangeMatch[1]);
    const endNum = Number(inheritedRangeMatch[2]);

    if (!Number.isFinite(startNum) || !Number.isFinite(endNum) || endNum < startNum) {
      return { items: [cleanToken], prefix: lastPrefix };
    }

    const results = [];
    for (let i = startNum; i <= endNum; i++) {
      results.push(`${lastPrefix}${i}`);
    }

    return { items: results, prefix: lastPrefix };
  }

  const singleMatch = cleanToken.match(/^([A-Za-z]+)(\d+)$/);

  if (singleMatch) {
    return { items: [cleanToken], prefix: singleMatch[1] };
  }

  return { items: [cleanToken], prefix: lastPrefix };
}

function getDesignatorList(designatorValue) {
  const text = String(designatorValue || "").trim();

  if (!text) {
    return [];
  }

  const cleanedText = text.replace(/\([^)]*\)/g, "").trim();

  const rawTokens = cleanedText
    .split(/[,\n;]+|\s{2,}/)
    .map((part) => part.trim())
    .filter((part) => part !== "");

  const expanded = [];
  let lastPrefix = "";

  rawTokens.forEach((token) => {
    const result = expandDesignatorToken(token, lastPrefix);
    expanded.push(...result.items);
    lastPrefix = result.prefix || lastPrefix;
  });

  return expanded;
}

function getDesignatorPrefixes(designators) {
  return [...new Set(
    designators
      .map((designator) => {
        const match = String(designator || "").trim().match(/^([A-Za-z]+)/);
        return match ? match[1].toUpperCase() : "";
      })
      .filter((prefix) => prefix !== "")
  )];
}


function getDesignatorTypeExamples(designators) {
  const examplesByPrefix = {};

  designators.forEach((designator) => {
    const cleanDesignator = String(designator || "").trim();
    const match = cleanDesignator.match(/^([A-Za-z]+)/);

    if (!match) return;

    const prefix = match[1].toUpperCase();

    if (!examplesByPrefix[prefix]) {
      examplesByPrefix[prefix] = cleanDesignator;
    }
  });

  return examplesByPrefix;
}



function validateRows(rows, columns) {
  // Pass 1: build a global map of designators across the whole BOM


const globalDesignatorMap = {};

rows.forEach((row) => {
  const designatorValue = columns.designator ? row[columns.designator] : row["Designator"];
  const rawLineValue = columns.line ? row[columns.line] : row["Line"];
  const currentLine = String(rawLineValue ?? "").trim();
  const designators = getDesignatorList(designatorValue);

  designators.forEach((designator) => {
    if (!globalDesignatorMap[designator]) {
      globalDesignatorMap[designator] = [];
    }

    globalDesignatorMap[designator].push({
      line: currentLine
    });
  });
});




  const validatedRows = rows.map((row, rowIndex) => {
    const internalNotes = [];
    const customerIssues = [];
    const errorFlags = {
      mpn: false,
      qty: false,
      designator: false,
      leads: false
    };

    const qtyValue = columns.quantity ? row[columns.quantity] : row["Quantity"];
    const designatorValue = columns.designator ? row[columns.designator] : row["Designator"];
    const mpnValue = columns.mpn ? row[columns.mpn] : row["MPN"];
    const descriptionValue = columns.description ? row[columns.description] : row["Description"];
    const partClassValue = row["Part Class"];
    const noOfLeadsValue = row["No of Leads"];
    const hasNoOfLeads = String(noOfLeadsValue ?? "").trim() !== "";
    const isDoNotPlace = partClassValue === "Other DO NOT PLACE";

     const qty = parseQty(qtyValue);
const designators = getDesignatorList(designatorValue);
const designatorCount = designators.length;
const designatorTypeExamples = getDesignatorTypeExamples(designators);
const designatorPrefixes = Object.keys(designatorTypeExamples);
    
    const hasMpn = String(mpnValue || "").trim() !== "";
    const hasDesignators = String(designatorValue || "").trim() !== "";
    const hasQty = qty !== null;

    // Internal only
    if (partClassValue === "Review") {
      internalNotes.push("Part Class needs review");
    }

    if (partClassValue === "Through Hole TH" && !hasNoOfLeads) {
      internalNotes.push("Missing No of Leads for Through Hole part");
      errorFlags.leads = true;
    }

    if ((qty === 0 || !hasMpn) && partClassValue !== "Other DO NOT PLACE") {
      internalNotes.push("Possible Other DO NOT PLACE");
    }

    // Customer-facing BOM inconsistencies only
    if (!isDoNotPlace) {
      if (!hasMpn) {
        customerIssues.push({
          type: "missing_mpn",
          message: `Missing MPN. Description: ${descriptionValue || "N/A"}`
        });
        errorFlags.mpn = true;
      }

      if (!hasQty) {
        customerIssues.push({
          type: "missing_qty",
          message: "Missing Quantity"
        });
        errorFlags.qty = true;
      }

      if (qty === 0) {
        customerIssues.push({
          type: "qty_zero",
          message: "Quantity is zero"
        });
        errorFlags.qty = true;
      }

      if (hasQty && hasDesignators && designatorCount > 0 && qty !== designatorCount) {
        customerIssues.push({
          type: "qty_designator_mismatch",
          message: `Quantity is ${qty}, but ${designatorCount} designator${designatorCount === 1 ? "" : "s"} were found: ${designators.join(", ")}`
        });
        errorFlags.qty = true;
        errorFlags.designator = true;
      }

if (designatorPrefixes.length > 1) {
  const exampleDesignators = designatorPrefixes
    .map((prefix) => designatorTypeExamples[prefix])
    .filter(Boolean);

  customerIssues.push({
    type: "mixed_designator_prefixes",
    message: `There are different designator types in the same row. Examples found: ${exampleDesignators.join(" and ")}`
  });

  errorFlags.designator = true;
}






      if (hasMpn && !hasQty) {
        customerIssues.push({
          type: "mpn_without_qty",
          message: "MPN exists but Quantity is missing"
        });
        errorFlags.mpn = true;
        errorFlags.qty = true;
      }

      if (hasQty && qty > 1 && !hasDesignators) {
        customerIssues.push({
          type: "missing_designators_multi_qty",
          message: `Quantity is ${qty}, but no designators were found`
        });
        errorFlags.designator = true;
      }

 const currentLineValue = String(columns.line ? row[columns.line] : row["Line"] ?? "").trim();

const duplicatedInThisRow = [...new Set(
  designators.filter((designator) => {
    const occurrences = globalDesignatorMap[designator] || [];

    const otherLines = [...new Set(
      occurrences
        .map((item) => String(item.line ?? "").trim())
        .filter((line) => line !== "" && line !== currentLineValue)
    )];

    // Only flag if the same designator exists in some OTHER line
    return otherLines.length > 0;
  })
)];

if (duplicatedInThisRow.length > 0) {
  customerIssues.push({
    type: "duplicate_designators",
    message: `Duplicate designators found in BOM: ${duplicatedInThisRow.join(", ")}`
  });
  errorFlags.designator = true;
}





    }

    return {
      ...row,
      "Validation Notes": internalNotes.join(" | "),
      "__customerIssues": customerIssues,
      "__errorFlags": errorFlags
    };
  });

  const reportLines = validatedRows
    .filter((row) => Array.isArray(row.__customerIssues) && row.__customerIssues.length > 0)
    .flatMap((row) => {
      const lineValue = columns.line ? row[columns.line] : row["Line"];

      return row.__customerIssues.map((issue) => {
        return `<strong>Line ${lineValue || "N/A"}:</strong> ${issue.message}`;
      });
    });

  return {
    validatedRows,
    reportLines
  };
}

module.exports = {
  validateRows
};