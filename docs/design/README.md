# The design

Every screen is here twice: as a picture to look at, and as a finished page to copy from.

To see a page as it is, download the project and open the file in a browser. Make the window narrow to see it on a phone. It is the same markup.

## Build a page from it

1. Copy the markup from [`pages/`](pages) and keep the class names. All styles are in `web/canopy.css`, so a page needs no new ones.
2. Replace the example values with the answers of the API. [The plan for the pages](../frontend.md) says which part loads what.
3. Replace the labels with the ones in `web/words/`.
4. Compare your page with the picture, on a wide screen and on a phone.

The line at the bottom ("Example data…") belongs to the design only.

## The screens

| Screen | Page | Picture |
| --- | --- | --- |
| Landing page | [landing](pages/landing.html) | [Example home pages](../../web/public/site/) |
| Home | [home](pages/home.html) | [wide](home.webp), [phone](phone-home.webp), [another NGO in German](home-other-ngo.webp) |
| Home with a landscape as its picture | [home-lake](pages/home-lake.html) | [wide](burundi-kids-home.webp), [phone](burundi-kids-phone-home.webp) |
| Moving the cards | [home-move-the-cards](pages/home-move-the-cards.html) | [wide](move-the-cards.webp) |
| One card did not load | [home-one-card-failed](pages/home-one-card-failed.html) | |
| Search, notifications, switching the NGO | [home-search](pages/home-search.html), [home-notifications](pages/home-notifications.html), [home-ngo-menu](pages/home-ngo-menu.html) | |
| Funding | [funding](pages/funding.html) | [wide](funding.webp) |
| Funding: loading, nothing found, server not reachable | [funding-loading](pages/funding-loading.html), [funding-empty](pages/funding-empty.html), [funding-error](pages/funding-error.html) | |
| One call | [one-call](pages/one-call.html) | [wide](one-call.webp), [phone](phone-call.webp) |
| One call: not clear, no deadline, just saved, sharing | [one-call-not-clear](pages/one-call-not-clear.html), [one-call-any-time](pages/one-call-any-time.html), [one-call-saved](pages/one-call-saved.html), [one-call-share](pages/one-call-share.html) | |
| News | [news](pages/news.html) | [wide](news.webp), [phone](phone-news.webp) |
| Applications | [applications](pages/applications.html) | [wide](applications.webp) |
| Our NGO | [look](pages/our-ngo-look.html), [criteria](pages/our-ngo-criteria.html), [sources](pages/our-ngo-sources.html), [team](pages/our-ngo-team.html), [own server](pages/our-ngo-own-server.html) | [criteria](settings-criteria.webp) |
| Log in | [log-in](pages/log-in.html) | |
| First questions | [1](pages/first-questions-1.html), [2](pages/first-questions-2.html), [3](pages/first-questions-3.html), [4](pages/first-questions-4.html), [5](pages/first-questions-5.html), [finished](pages/first-questions-6.html) | |

All people, calls, news and numbers in the pages are made up.
