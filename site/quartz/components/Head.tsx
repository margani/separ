import { joinSegments, pathToRoot } from "../util/path"
import { CSSResourceToStyleElement, JSResourceToScriptElement } from "../util/resources"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { unescapeHTML } from "../util/escape"
import { isFa, ui } from "./separ/lang"

// Written for Separ rather than kept from Quartz: the stock head preconnects to Google Fonts and
// cdnjs and builds social tags from a domain this project does not have yet.
export default (() => {
  const Head: QuartzComponent = ({ fileData, externalResources }: QuartzComponentProps) => {
    const site = ui(isFa(fileData.slug)).site
    const page = String(fileData.frontmatter?.title ?? site)
    const description = String(
      fileData.frontmatter?.description ?? unescapeHTML(fileData.description?.trim() ?? ""),
    )
    const base = fileData.slug === "404" ? "/" : pathToRoot(fileData.slug!)
    const { css, js, additionalHead } = externalResources
    return (
      <head>
        <meta charSet="utf-8" />
        <title>{page === site ? site : `${page} · ${site}`}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content={description} />
        <meta name="referrer" content="no-referrer" />
        {process.env.SEPAR_RELEASE !== "1" && <meta name="robots" content="noindex" />}
        <link rel="icon" href={joinSegments(base, "static/icon.svg")} type="image/svg+xml" />
        <script src="/static/theme.js" />
        {css.map((resource) => CSSResourceToStyleElement(resource, true))}
        {js
          .filter((resource) => resource.loadTime === "beforeDOMReady")
          .map((res) => JSResourceToScriptElement(res, true))}
        {additionalHead.map((resource) =>
          typeof resource === "function" ? resource(fileData) : resource,
        )}
      </head>
    )
  }
  return Head
}) satisfies QuartzComponentConstructor
