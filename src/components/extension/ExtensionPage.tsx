import { Trans, useLingui } from "@lingui/react/macro";

export function ExtensionPage() {
  const { t } = useLingui();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4">
      <section className="bg-base-200 rounded-box space-y-3 px-4 py-6">
        <h2 className="text-2xl font-semibold">
          <Trans>Sign in to Moodle automatically</Trans>
        </h2>
        <p className="text-base-content/75 text-lg">
          <Trans>
            Sign in to Moodle once with your university account. When you open
            an assignment or lecture link later, InNoHassle Tools can sign you
            back in and return you to that page.
          </Trans>
        </p>
        <ul className="text-base-content/75 list-disc space-y-2 ps-5">
          <li>
            <Trans>
              Search Moodle courses by name, open your grades, and download
              course files as ZIP archives from the extension menu.
            </Trans>
          </li>
          <li>
            <Trans>
              Pin the university services you use most, such as campus maps,
              room booking, and mail.
            </Trans>
          </li>
          <li>
            <Trans>
              Sync Moodle deadlines to your InNoHassle calendar. Sending
              additional Moodle data for InNoHassle search and recommendations
              is off by default.
            </Trans>
          </li>
        </ul>
      </section>
      <div className="grid gap-4 @xl/content:grid-cols-2 @4xl/content:grid-cols-3">
        <a
          href="https://chromewebstore.google.com/detail/innohassle-tools/cbeffcchbpgcmaphbpnnnjbaighmobmn"
          target="_blank"
          className="group bg-base-200 hover:bg-base-300 rounded-box flex flex-row gap-4 px-4 py-6"
        >
          <div className="w-12">
            <span className="icon-[logos--chrome] text-primary text-5xl" />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-base-content flex items-center text-2xl font-semibold">
              <Trans>Chrome extension</Trans>
              <span className="icon-[material-symbols--open-in-new-rounded] ml-1" />
            </p>
            <p className="text-base-content/75 text-lg">
              <Trans>
                Install the extension for Chromium-based browsers (Chrome, Edge,
                Yandex Browser, Arc) from the Chrome Web Store.
              </Trans>
            </p>
          </div>
        </a>
        <a
          href="https://api.innohassle.ru/extension/latest-firefox.xpi"
          className="group bg-base-200 hover:bg-base-300 rounded-box flex flex-row gap-4 px-4 py-6"
        >
          <div className="w-12">
            <span className="icon-[logos--firefox] text-primary text-5xl" />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-base-content flex items-center text-2xl font-semibold">
              <Trans>Firefox extension</Trans>
              <span className="icon-[material-symbols--open-in-new-rounded] ml-1" />
            </p>
            <p className="text-base-content/75 text-lg">
              <Trans>
                Install the extension for Firefox-based browsers from our
                servers (supports automatic updates).
              </Trans>
            </p>
          </div>
        </a>
        <a
          href="https://github.com/one-zero-eight/browser-extension"
          target="_blank"
          className="group bg-base-200 hover:bg-base-300 rounded-box flex flex-row gap-4 px-4 py-6"
        >
          <div className="w-12">
            <span className="icon-[mdi--github] text-base-content text-5xl" />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-base-content flex items-center text-2xl font-semibold">
              GitHub
              <span className="icon-[material-symbols--open-in-new-rounded] ml-1" />
            </p>
            <p className="text-base-content/75 text-lg">
              <Trans>
                Check out the source code, report issues and contribute to the
                project on GitHub.
              </Trans>
            </p>
          </div>
        </a>
      </div>
      <div className="grid gap-4 @xl/content:grid-cols-2 @4xl/content:grid-cols-3">
        {[
          {
            file: "01-services-popup.webp",
            alt: t`Extension menu with shortcuts to university services and the Moodle autologin switch`,
          },
          {
            file: "02-course-search.webp",
            alt: t`Searching for math in the extension shows two matching Moodle courses`,
          },
          {
            file: "03-customize-links.webp",
            alt: t`Extension settings showing Moodle autologin and successful calendar and course data sync`,
          },
        ].map(({ file, alt }) => (
          <img
            key={file}
            src={`https://storage.innohassle.ru/website-static/extension/${file}`}
            alt={alt}
            width={1280}
            height={800}
            className="rounded-box h-auto w-full"
          />
        ))}
      </div>
    </div>
  );
}
