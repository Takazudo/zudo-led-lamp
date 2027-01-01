// Deploy the checked, static zudo-doc artifact without rebundling it.
export default {
  worker: {
    name: "zudo-led-lamp-docs",
    compatibilityDate: "2027-01-01",
    observability: { enabled: true },
    // The custom hostname is bound once on the Worker. CI has Worker Editor
    // access only, with no zone or DNS write permission.
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
};
