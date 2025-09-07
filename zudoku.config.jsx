/** @type {import('toxbox').toxboxConfig} */
const config = {
  site: {
    showPoweredBy: false,
    logo: {
      src: { light: "/toxbox_footer.png", dark: "/toxbox_footer.png" },
      alt: "Toxbox",
      width: 130,
    },
  },
  navigation: [
    {
      type: "category",
      label: "Documentation",
      items: [
        {
          type: "category",
          label: "Getting Started",
          icon: "sparkles",
          items: [
            "/introduction",
            {
              type: "link",
              icon: "folder-cog",
              badge: {
                label: "New",
                color: "purple",
              },
              label: "API Reference",
              to: "/api",
            },
          ],
        },
        {
          type: "category",
          label: "Our other products",
          collapsible: false,
          icon: "link",
          items: [
            {
              type: "link",
              icon: "book",
              label: "ToxBox: 24/7 AI Calling Agent",
              to: "https://toxboxai.com",
            },
            {
              type: "link",
              icon: "book",
              label: "ProHirex: Complete Hiring Solution",
              to: "https://prohirex.provaantech.com",
            },
            {
              type: "link",
              icon: "book",
              label: "Provaantech",
              to: "https://provaantech.com",
            },
          ],
        },
      ],
    },
    {
      type: "link",
      to: "/api",
      label: "API Reference",
    },
  ],
  redirects: [{ from: "/", to: "/introduction" }],
  apis: [
    {
      type: "file",
      input: "./apis/openapi.yaml",
      path: "/api",
    },
  ],
};

export default config;
