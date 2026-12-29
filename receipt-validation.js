function validateReceiptDetails(receipt) {
  if (
    !receipt ||
    typeof receipt.bill !== "string" || !/^DD\d{8}$/.test(receipt.bill) ||
    !["UPI", "Card", "Cash"].includes(receipt.mode) ||
    typeof receipt.date !== "string" || receipt.date.length > 100 ||
    !Number.isFinite(receipt.total) || receipt.total < 0 ||
    !Array.isArray(receipt.items) || receipt.items.length < 1 || receipt.items.length > 50
  ) {
    return "The receipt details are invalid.";
  }

  const validItems = receipt.items.every((item) =>
    item && typeof item.name === "string" && item.name.length > 0 && item.name.length <= 160 &&
    typeof item.counter === "string" && item.counter.length > 0 && item.counter.length <= 120 &&
    Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 99 &&
    Number.isFinite(item.price) && item.price >= 0 && item.price <= 100_000,
  );
  const calculatedTotal = validItems ? receipt.items.reduce((sum, item) => sum + item.qty * item.price, 0) : NaN;
  const totalDifference = Math.abs(calculatedTotal - receipt.total);
  const roundingTolerance = 0.01 + Number.EPSILON * Math.max(calculatedTotal, receipt.total);
  return validItems && totalDifference <= roundingTolerance
    ? null
    : "The receipt items or total are invalid.";
}

module.exports = validateReceiptDetails;
