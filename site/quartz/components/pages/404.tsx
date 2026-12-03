import { QuartzComponent, QuartzComponentConstructor } from "../types"

// One static file answers every unknown address, so it cannot know the reader's language: say both.
const NotFound: QuartzComponent = () => (
  <article class="popover-hint not-found">
    <h1>404</h1>
    <p>This page does not exist.</p>
    <p>
      <a href="/">Go to the English home page</a>
    </p>
    <div lang="fa" dir="rtl">
      <p>این صفحه وجود ندارد.</p>
      <p>
        <a href="/index.fa">رفتن به صفحه‌ی اصلی فارسی</a>
      </p>
    </div>
  </article>
)

export default (() => NotFound) satisfies QuartzComponentConstructor
