import { PageFrame, PageFrameProps } from "./types"
import { Checked, Draft, Nav, PathBox, SiteFooter, Toc, TopBar } from "../separ/parts"
import { isFa, ui } from "../separ/lang"

/** Separ's only frame: top bar, topic list, article, table of contents, footer. */
export const DefaultFrame: PageFrame = {
  name: "default",
  render({ componentData, header, beforeBody, pageBody: Content, left }: PageFrameProps) {
    return (
      <>
        <a class="skip" href="#main">
          {ui(isFa(componentData.fileData.slug)).skip}
        </a>
        <TopBar {...componentData} />
        <Draft {...componentData} />
        <div class="layout">
          <div class="side">
            {left.map((C) => (
              <C {...componentData} />
            ))}
            <Nav {...componentData} />
          </div>
          <main id="main" class="center">
            {[...header, ...beforeBody].map((C) => (
              <C {...componentData} />
            ))}
            <Checked {...componentData} />
            <Content {...componentData} />
            <PathBox {...componentData} />
          </main>
          <aside class="toc-side">
            <Toc {...componentData} />
          </aside>
        </div>
        <SiteFooter {...componentData} />
      </>
    )
  },
}
