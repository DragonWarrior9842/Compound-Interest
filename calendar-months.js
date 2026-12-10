// Measure calendar months from the start date, clamping anniversaries to month end.
function calcMonths(startDate, endDate) {
  const year = startDate.getFullYear();
  const month = startDate.getMonth();
  const day = startDate.getDate();

  // UTC dates let us count calendar days independently of daylight-saving changes.
  function utcDate(y, m, d) {
    const date = new Date(0);
    date.setUTCFullYear(y, m, d);
    return date;
  }
  function anniversary(offset) {
    const lastDay = utcDate(year, month + offset + 1, 0).getUTCDate();
    return utcDate(year, month + offset, Math.min(day, lastDay)).getTime();
  }

  const end = utcDate(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
  let wholeMonths = (endDate.getFullYear() - year) * 12 + endDate.getMonth() - month;
  if (anniversary(wholeMonths) > end) wholeMonths--;

  const anchor = anniversary(wholeMonths);
  const remaining = end - anchor;
  return {
    b: wholeMonths + remaining / (anniversary(wholeMonths + 1) - anchor),
    rawYears: Math.floor(wholeMonths / 12),
    rawMonths: wholeMonths % 12,
    rawDays: remaining / 86400000
  };
}
