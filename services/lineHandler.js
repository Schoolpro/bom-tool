function ensureLineColumn(rows, columns) {
  let lineColumnName = columns.line;

  // If the BOM does not have a line column, create one and enumerate all rows
  if (!lineColumnName) {
    lineColumnName = "Line";

    rows.forEach((row, index) => {
      row[lineColumnName] = index + 1;
    });

    return {
      rows,
      lineColumnName
    };
  }

  // If the BOM already has a line column:
  // - preserve existing line values
  // - cloned rows keep the same previous line
  // - added rows get NEW incremental line numbers
  let lastKnownLine = "";
  let maxNumericLine = 0;

  rows.forEach((row) => {
    const currentValue = row[lineColumnName];
    const numericValue = Number(currentValue);

    if (currentValue !== undefined && String(currentValue).trim() !== "") {
      lastKnownLine = currentValue;

      if (Number.isFinite(numericValue) && numericValue > maxNumericLine) {
        maxNumericLine = numericValue;
      }
    }
  });

  rows.forEach((row, index) => {
    const currentValue = row[lineColumnName];
    const isAddedRow = row["__isAddedRow"] === true;

    if (currentValue !== undefined && String(currentValue).trim() !== "") {
      lastKnownLine = currentValue;
      return;
    }

    if (isAddedRow) {
      maxNumericLine += 1;
      row[lineColumnName] = maxNumericLine;
      lastKnownLine = row[lineColumnName];
      return;
    }

    if (lastKnownLine !== "") {
      row[lineColumnName] = lastKnownLine;
    } else {
      row[lineColumnName] = index + 1;
      lastKnownLine = row[lineColumnName];
    }
  });

  return {
    rows,
    lineColumnName
  };
}

module.exports = {
  ensureLineColumn
};