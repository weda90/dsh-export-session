/* Generated from docs/designs/template.html — unified diffs as written. */

export const patchRetry = "@@ -10,6 +10,18 @@ impl HttpClient {\n pub async fn fetch(&self, url: &str) -> Result<Response> {\n-    let resp = self.client.get(url).send().await?;\n-    Ok(resp)\n+    self.send_with_retry(url, 3).await\n }\n+\n+async fn send_with_retry(&self, url: &str, max: u32) -> Result<Response> {\n+    let mut delay = Duration::from_millis(200);\n+    for attempt in 1..=max {\n+        match self.client.get(url).send().await {\n+            Ok(r) if !r.status().is_server_error() => return Ok(r),\n+            Err(e) if attempt == max => return Err(e.into()),\n+            _ => sleep(delay).await,\n+        }\n+        delay *= 2;\n+    }\n+    unreachable!()\n+}";

export const patchImport = "@@ -1,4 +1,5 @@\n use reqwest::{Client, Response};\n+use tokio::time::{sleep, Duration};\n \n pub struct HttpClient {\n     client: Client,";
