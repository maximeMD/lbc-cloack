/**
 * POC: Scrape a Leboncoin listing using CloakBrowser (TypeScript / Playwright)
 *
 * Usage:
 *   npm run scrape -- <url>
 *   npm run scrape -- https://www.leboncoin.fr/ad/ventes_immobilieres/3010768102
 */

import { launch } from "cloakbrowser";

interface ListingData {
  url: string;
  pageTitle: string;
  title: string | null;
  price: string | null;
  location: string | null;
  description: string | null;
  attributes: string[];
  seller: string | null;
  date: string | null;
  images: string[];
}

async function scrapeListing(url: string): Promise<ListingData> {
  const browser = await launch({
    headless: true,
    humanize: true,
    locale: "fr-FR",
    timezone: "Europe/Paris",
  });

  try {
    const page = await browser.newPage();

    // Block images/fonts — faster load
    await page.route(
      "**/*.{png,jpg,jpeg,webp,gif,svg,woff,woff2,ttf,otf}",
      (route) => route.abort()
    );

    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });

    // Accept cookie banner if present
    for (const text of ["Tout accepter", "Accepter"]) {
      try {
        await page
          .locator(`button:has-text("${text}")`)
          .first()
          .click({ timeout: 3_000 });
        break;
      } catch {
        // no banner / already accepted
      }
    }

    // Wait for React hydration — LBC keeps XHR alive so networkidle never fires
    await page.waitForSelector("h1, [data-qa-id='adview_title']", {
      timeout: 20_000,
    });
    await page.waitForTimeout(2_000); // let attributes/location hydrate

    // Passed as string so tsx doesn't inject __name helpers into browser context
    const data = await page.evaluate(`(function () {
      function getText(sel) {
        var el = document.querySelector(sel);
        return el ? el.innerText.trim() : null;
      }

      var title =
        getText("h1") ||
        getText("[data-qa-id='adview_title']");

      var price =
        getText("[data-qa-id='adview_price']") ||
        getText("[aria-label*='prix']") ||
        getText("[class*='price']");

      var location =
        getText("[data-qa-id='adview_location_informations']") ||
        getText("[data-qa-id='location-informations']") ||
        getText("[aria-label*='localisation']") ||
        getText("[class*='location']");

      var description =
        getText("[data-qa-id='adview_description_container']") ||
        getText("[data-qa-id='adview-description']") ||
        getText("p[class*='description']");

      var attrEls = document.querySelectorAll(
        "[data-qa-id='criteria_item'], [data-qa-id='adview_criterias'] li"
      );
      var attributes = Array.from(attrEls).map(function(el) { return el.innerText.trim(); });

      var seller =
        getText("[data-qa-id='adview_store_name']") ||
        getText("[class*='seller']") ||
        getText("[data-qa-id='seller-name']");

      var dateEl = document.querySelector("[data-qa-id='adview_date'], time[datetime]");
      var date = dateEl
        ? (dateEl.getAttribute("datetime") || dateEl.innerText.trim())
        : null;

      var imgEls = document.querySelectorAll("img[src*='leboncoin']");
      var seen = {};
      var images = Array.from(imgEls)
        .map(function(i) { return i.src; })
        .filter(function(src) { return src.includes("/images/"); })
        .filter(function(src) {
          if (seen[src]) return false;
          seen[src] = true;
          return true;
        })
        .slice(0, 10);

      // LBC is Next.js — real data lives in __NEXT_DATA__
      var nd = null;
      try {
        var ndEl = document.querySelector("script#__NEXT_DATA__");
        if (ndEl) nd = JSON.parse(ndEl.textContent || "");
      } catch(e) {}

      if (nd) {
        // Walk props.pageProps to find the ad object
        var props = nd && nd.props && nd.props.pageProps;
        var ad = props && (props.ad || props.adData || props.listing || props.data);

        if (ad) {
          if (!title && ad.subject) title = ad.subject;
          if (!price && ad.price != null)
            price = Array.isArray(ad.price) ? ad.price[0] + " €" : ad.price + " €";
          if (!location && ad.location)
            location = [ad.location.city, ad.location.zipcode,
                        ad.location.department_name].filter(Boolean).join(", ");
          if (!description && ad.body) description = ad.body;
          if (!date && ad.first_publication_date) date = ad.first_publication_date;
          if (!seller && ad.owner && ad.owner.name) seller = ad.owner.name;
          if (images.length === 0 && ad.images && ad.images.urls)
            images = ad.images.urls.slice(0, 10);
          // attributes from attributes array
          if (attributes.length === 0 && ad.attributes) {
            attributes = ad.attributes
              .filter(function(a) { return a.key_label; })
              .map(function(a) {
                return a.key_label + ": " + (a.value_label || a.value);
              });
          }
        }
      }

      return { title: title, price: price, location: location, description: description,
               attributes: attributes, seller: seller, date: date, images: images };
    })()`) as Omit<ListingData, "url" | "pageTitle">;

    return {
      url,
      pageTitle: await page.title(),
      ...data,
    };
  } finally {
    await browser.close();
  }
}

// ── main ──────────────────────────────────────────────────────────────────────
const url = process.argv[2];
if (!url) {
  console.error("Usage: npm run scrape -- <leboncoin-url>");
  process.exit(1);
}
console.error(`Scraping: ${url}\n`);

scrapeListing(url)
  .then((result) => console.log(JSON.stringify(result, null, 2)))
  .catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
  });
