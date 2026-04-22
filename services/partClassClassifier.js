function getText(row, columnName) {
  if (!columnName) return "";
  return String(row[columnName] || "").toUpperCase();
}

function classifyPart(row, columns) {
  const description = getText(row, columns.description);
  const mpn = getText(row, columns.mpn);
  const footprint = getText(row, columns.footprint);
  const bomNotes = getText(row, columns.bomNotes);
  const comments = getText(row, columns.comments);



const digikey = row.__digikey || {};
const digikeyDescription = String(digikey.description || "").toUpperCase();
const digikeyPackageType = String(digikey.packageType || "").toUpperCase();
const digikeyMountingType = String(digikey.mountingType || "").toUpperCase();

  const strongText = `${description} ${mpn} ${footprint} ${bomNotes} ${comments} ${digikeyDescription} ${digikeyPackageType} ${digikeyMountingType}`;


  if (
    strongText.includes("DNP") ||
    strongText.includes("DNI") ||
    strongText.includes("DO NOT PLACE") ||
    strongText.includes("DO NOT INSTALL") ||
    strongText.includes("NOT INSTALLED")
  ) {
    return {
      partClass: "Other DO NOT PLACE",
      reason: "Matched DNP/DNI/DO NOT PLACE rule"
    };
  }


if (digikeyMountingType.includes("THROUGH HOLE")) {
  return {
    partClass: "Through Hole TH",
    reason: "Classified as Through Hole TH because DigiKey mounting type is Through Hole"
  };
}




   const designator = getText(row, columns.designator);
  const libref = getText(row, columns.libref);

  const pcbStrongText = `${mpn} ${libref} ${footprint}`;
  const pcbDescriptionText = `${description} ${bomNotes} ${comments}`;

  const hasStrongPcbSignal =
    /\bPCB\b/.test(mpn) ||
    /\bPCBA\b/.test(mpn) ||
    /\bPCB\b/.test(libref) ||
    /\bPCBA\b/.test(libref) ||
    /\bPCB\b/.test(footprint) ||
    /\bPCBA\b/.test(footprint);

  const hasOnlyDescriptionPcbSignal =
    /\bPCB\b/.test(pcbDescriptionText) ||
    /\bPCBA\b/.test(pcbDescriptionText);

  if (hasStrongPcbSignal) {
    return {
      partClass: "PCB PCB",
      reason: "Matched PCB/PCBA rule from MPN/LIBREF/Footprint"
    };
  }

  if (strongText.includes("LABEL")) {
    return {
      partClass: "Label Label",
      reason: "Matched LABEL rule"
    };
  }

  if (strongText.includes("STENCIL")) {
    return {
      partClass: "Stencil Stencil",
      reason: "Matched STENCIL rule"
    };
  }

  if (strongText.includes("CABLE") || strongText.includes("HARNESS")) {
    return {
      partClass: "Cable Cable",
      reason: "Matched CABLE/HARNESS rule"
    };
  }

  if (
    strongText.includes("SCREW") ||
    strongText.includes("NUT") ||
    strongText.includes("WASHER") ||
    strongText.includes("SPACER") ||
    strongText.includes("STANDOFF") ||
    strongText.includes("MECHANICAL")
  ) {
    return {
      partClass: "Mechanical Mechanical",
      reason: "Matched mechanical hardware rule"
    };
  }

  if (strongText.includes("SOD-323")) {
    return {
      partClass: "SMT SOD-323",
      reason: "Matched SOD-323 rule"
    };
  }

  if (strongText.includes("MICRO BGA")) {
    return {
      partClass: "SMT Micro BGA",
      reason: "Matched MICRO BGA rule"
    };
  }

  if (strongText.includes("QFN")) {
    return {
      partClass: "Active QFN",
      reason: "Matched QFN rule"
    };
  }

  if (strongText.includes("BGA")) {
    return {
      partClass: "Active BGA",
      reason: "Matched BGA rule"
    };
  }

  if (/\bIC\b/.test(strongText)) {
  return {
    partClass: "Active IC",
    reason: "Matched IC rule"
  };
}

  if (strongText.includes("DIODE")) {
    return {
      partClass: "SMT Diode",
      reason: "Matched DIODE rule"
    };
  }

  if (strongText.includes("0201")) return { partClass: "SMT 0201", reason: "Matched 0201 size rule" };
  if (strongText.includes("0402")) return { partClass: "SMT 0402", reason: "Matched 0402 size rule" };
  if (strongText.includes("0603")) return { partClass: "SMT 0603", reason: "Matched 0603 size rule" };
  if (strongText.includes("0805")) return { partClass: "SMT 0805", reason: "Matched 0805 size rule" };
  if (strongText.includes("1206")) return { partClass: "SMT 1206", reason: "Matched 1206 size rule" };
  if (strongText.includes("1210")) return { partClass: "SMT 1210", reason: "Matched 1210 size rule" };
  if (strongText.includes("1806")) return { partClass: "SMT 1806", reason: "Matched 1806 size rule" };
  if (strongText.includes("1812")) return { partClass: "SMT 1812", reason: "Matched 1812 size rule" };
  if (strongText.includes("1825")) return { partClass: "SMT 1825", reason: "Matched 1825 size rule" };
  if (strongText.includes("2010")) return { partClass: "SMT 2010", reason: "Matched 2010 size rule" };
  if (strongText.includes("2512")) return { partClass: "SMT 2512", reason: "Matched 2512 size rule" };
  if (strongText.includes("2920")) return { partClass: "SMT 2920", reason: "Matched 2920 size rule" };

  const footprintWeak = getText(row, columns.footprint);
  const weakText = `${designator} ${libref} ${footprintWeak}`;

// Detect connector / through-hole hints (weak evidence)
if (
  weakText.startsWith("J") ||
  weakText.startsWith("P") ||
  weakText.includes("CONN") ||
  weakText.includes("CONNECTOR") ||
  weakText.includes("HEADER") ||
  weakText.includes("RECEPTACLE") ||
  weakText.includes("TERMINAL") ||
  weakText.includes("TH") ||
  weakText.includes("THT") ||
  weakText.includes("PTH")
) {
  return {
    partClass: "Review",
    reason: "Connector / Through-hole hint detected from designator/footprint; confirm manually"
  };
}

  return {
    partClass: "Review",
    reason: "No matching rule found"
  };
}

module.exports = {
  classifyPart
};