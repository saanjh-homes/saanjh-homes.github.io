import { Notice, SECOND } from "./Notice";

const BROWSERS = [
  ["Chrome and Edge", "Open Settings, search for “JavaScript” and allow it."],
  ["Safari", "Open Settings, then Security, and tick “Enable JavaScript”. On an iPhone it is in the Settings app, under Safari and Advanced."],
  ["Firefox", "Mostly an add-on blocks it. Allow this site there."],
];

/**
 * For visitors with JavaScript turned off: the site cannot run, so it says so (Jay, 31 December 2026). Only such a browser reads what stands in <noscript>.
 * "Continue with pictures" is a plain link: its target stands in front of the message and takes it away (globals.css).
 */
export function NoScript() {
  return (
    <noscript>
      <span id="pictures" className="fixed left-0 top-0" />
      <div role="dialog" aria-labelledby="needs-script" data-nosnippet="" className="notice notice-script fixed inset-0 z-[120] overflow-y-auto overscroll-contain bg-deep text-stone">
        <Notice
          id="needs-script"
          title="Please turn on JavaScript"
          lead="Saanjh is a 3D website, and JavaScript is switched off in your browser. Without it the tower, the walks through the homes and the contact form do not work."
          how="Where to turn it on"
          steps={
            <dl className="space-y-2.5">
              {BROWSERS.map(([name, text]) => (
                <div key={name}>
                  <dt className="font-semibold">{name}</dt>
                  <dd className="text-mist">{text}</dd>
                </div>
              ))}
            </dl>
          }
        >
          {/* an empty address is this page */}
          <a href="" className="cta">Load the page again</a>
          <a href="#pictures" className={SECOND}>Continue with pictures</a>
        </Notice>
      </div>
    </noscript>
  );
}
