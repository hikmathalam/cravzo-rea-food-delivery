// Fixture values for local preview and Playwright. Hosted quotes read the pricing_rules table.
export const demoPricingRows = [
  { code: "cart-delivery", amount_paise: 3000, rate_basis_points: null },
  { code: "cart-free-delivery-minimum", amount_paise: 49900, rate_basis_points: null },
  { code: "cart-platform", amount_paise: 500, rate_basis_points: null },
  { code: "cart-packaging", amount_paise: 1000, rate_basis_points: null },
  { code: "cart-simulated-tax", amount_paise: 0, rate_basis_points: 500 },
  { code: "cart-first50-minimum", amount_paise: 29900, rate_basis_points: null },
  { code: "cart-first50-discount", amount_paise: 5000, rate_basis_points: null },
];
