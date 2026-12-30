# Fundamentals desk

A free dashboard that tells you what is moving NQ, ES and gold, in plain words. It updates itself on GitHub. No server, no Claude, no cost to you or your visitors.

## Set it up

1. **Create the repository.** On GitHub, press **New repository**. Name it `fundamentals-desk`, choose **Public**, and create it. Public is what makes the updates free, and it means anyone can see the code.
2. **Upload the files.** On the new repository page, choose **uploading an existing file**. Drag in everything from this folder, then press **Commit changes**.
3. **Add the schedule file.** Computers often hide the `.github` folder, so it may not upload. Check whether you see `.github` in the file list. If not:
   - Press **Add file**, then **Create new file**.
   - Type this as the name: `.github/workflows/update.yml`
   - Open `schedule-file.txt`, copy everything, paste it in, and commit.
4. **Turn on the website.** Go to **Settings**, then **Pages**. Under **Source**, choose **GitHub Actions**.
5. **Run it once.** Go to **Actions**, open **Update dashboard**, and press **Run workflow**. When it turns green, your site is at `https://YOUR-NAME.github.io/fundamentals-desk/`.

If a run started before step 4, it will be red. That is normal. Run it again.

## Optional: better explanations with a free AI key

Without a key, each story gets a ready-made explanation for its type. With a key, Google's Gemini writes one for that exact story. It is called at most every 9 to 30 minutes, and every visitor shares the result.

1. Create a key in Google AI Studio. Do not turn on billing if you want it to stay free.
2. In your repository, go to **Settings**, **Secrets and variables**, **Actions**, **New repository secret**.
3. Name it `GEMINI_API_KEY` and paste the key there. Never put it in a file.

If the key stops working or the free limit runs out, the site goes back to the ready-made explanations.

`BLS_API_KEY` works the same way. It is a free key from the US Bureau of Labor Statistics that makes CPI and jobs results more reliable.

## Things you may want to change (`config.json`)

| Setting | What it does |
|---|---|
| `fedMode` | `hiking` or `cutting`. **Change this when the Fed changes direction.** It decides whether weak jobs data counts as good or bad for stocks. |
| `extraEvents` | Big dates beyond this week. The free calendar only covers the current week, so add new dates every month or two. |
| `feeds` | The news sources. |
| `maxStories` | How many stories to show. |

The scoring rules are in `rules.mjs`.

## What to know

- Updates are scheduled every 10 minutes, but GitHub can start them late, sometimes by 30 minutes or more.
- Results are filled in for CPI, PPI, jobs, unemployment, wages, job openings, jobless claims, retail sales and core PCE. Other releases show only the forecast.
- The calendar and price sources are free but unofficial. They can change or stop. The site keeps running without them and lists what is missing at the bottom.
- Headlines belong to their publishers. The site shows only the headline and a link. If you promote the site widely or earn money from it, check each source's terms first.
- This is information, not financial advice.
