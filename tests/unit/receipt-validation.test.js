const validateReceiptDetails = require("../../receipt-validation");

const validReceipt = {
  bill: "DD12345678",
  mode: "UPI",
  date: "2026-12-29",
  total: 25,
  items: [{ name: "Lunch", counter: "Cafe", qty: 1, price: 25 }],
};

describe("validateReceiptDetails", () => {
  test("accepts a receipt whose item total matches", () => {
    expect(validateReceiptDetails(validReceipt)).toBeNull();
  });

  test.each([
    ["invalid bill number", { bill: "12345678" }],
    ["unsupported payment method", { mode: "Bitcoin" }],
    ["total that does not match", { total: 26 }],
    ["zero item quantity", { items: [{ ...validReceipt.items[0], qty: 0 }] }],
  ])("rejects a receipt with %s", (_description, overrides) => {
    expect(validateReceiptDetails({ ...validReceipt, ...overrides })).not.toBeNull();
  });

  test("accepts a total within the currency rounding tolerance", () => {
    expect(validateReceiptDetails({ ...validReceipt, total: 25.01 })).toBeNull();
  });

  test("rejects a total more than one cent away from the item total", () => {
    expect(validateReceiptDetails({ ...validReceipt, total: 25.02 })).not.toBeNull();
  });
});
