/* Radio Tech Field Prep settings. Never put secret API keys here. */
window.RT_CONFIG = {
  siteName: "Radio Tech Field Prep",
  price: 9,
  provider: "stripe",
  stripe: {
    checkoutUrl: "https://buy.stripe.com/5kQ00k8ASabfds8fmDcIE06",
    productId: "prod_Vu6oUTFJU2zVwU",
    priceId: "price_1UsIaeIOhZqXcXBdlJffODp1",
    paymentLinkId: "plink_1UsIahIOhZqXcXBdJS3JqNZy"
  },
  subelements: {
    T1: { name: "Commission's Rules", exam: 6 },
    T2: { name: "Operating Procedures", exam: 3 },
    T3: { name: "Radio Wave Propagation", exam: 3 },
    T4: { name: "Amateur Radio Practices", exam: 2 },
    T5: { name: "Electrical Principles", exam: 4 },
    T6: { name: "Electronic and Electrical Components", exam: 4 },
    T7: { name: "Practical Circuits", exam: 4 },
    T8: { name: "Signals and Emissions", exam: 4 },
    T9: { name: "Antennas and Feed Lines", exam: 2 },
    T0: { name: "Safety", exam: 3 }
  },
  groups: ["T1A","T1B","T1C","T1D","T1E","T1F","T2A","T2B","T2C","T3A","T3B","T3C","T4A","T4B","T5A","T5B","T5C","T5D","T6A","T6B","T6C","T6D","T7A","T7B","T7C","T7D","T8A","T8B","T8C","T8D","T9A","T9B","T0A","T0B","T0C"],
  examQuestions: 35,
  passCount: 26
};
