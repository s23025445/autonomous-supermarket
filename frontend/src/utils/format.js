// Keep money in cents in the backend. Only turn it into dollars on screen.
export const money = (n) =>
  `A$${((n || 0) / 100).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (n) => Number(n || 0).toLocaleString("en-AU");
export const dec = (n, d = 1) => Number(n || 0).toFixed(d);
