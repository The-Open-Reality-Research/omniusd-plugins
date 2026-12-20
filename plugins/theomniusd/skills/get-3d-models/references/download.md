# Download the complete model directory on explicit request

Reuse matching package information if available. Otherwise, call `search_assets` with only the exact asset ID as `query`. Use the first package returned by the server.

Check the result ID and, if the user saw a preview, verify that the package matches its source and revision before fetching any files. If there is no matching package, stop and tell the user that the model could not be verified. Use the same `repo` and `revision` throughout the download.

`base_url` is a file URL prefix. Requesting it directly may return 404. To get the repository-relative model directory `root`, take the part of `base_url` after `/resolve/<revision>/` and remove the trailing slash. Keep the entire model directory, including metadata in its outermost folder. Do not fetch just the USD entry point or the entire dataset.

Use an existing CLI or SDK if it can download a specific directory recursively at the selected branch or commit. Otherwise, call the HTTP API directly using local tools. No CLI installation is required.

## List and download files

For ModelScope, follow these steps.

1. Send a GET request to `https://www.modelscope.cn/api/v1/datasets/<repo>` and read `Data.Id`. This identifies the dataset. The asset has a separate ID.
2. Send a GET request to `https://www.modelscope.cn/api/v1/datasets/<Data.Id>/repo/tree` with URL-encoded parameters `Root=<root>`, `Revision=<revision>`, `Recursive=true`, `PageNumber=1`, and `PageSize=100`. Increment the page number until you have read all `Data.TotalCount` entries in `Data.Files`, including directory entries.
3. Process only `blob` entries whose `Path` starts with the exact `<root>/` prefix. Strip that prefix once to get each file's relative path. Append the relative path to `base_url` and download the file, following the source host's file redirects.

For Hugging Face, use the dataset repository tree API or an existing SDK to list the same subtree recursively at the selected revision. Follow pagination and apply the same relative path rule.

## Save and deliver files

- Save files in a new project directory. Preserve all relative paths, including hidden directories such as `.metadata`, `.simready`, and `.thumbs`, as well as USD layers, payloads, materials, textures, and license files. Reject unsafe paths and never overwrite existing work.
- Check that each request succeeds and report any incomplete transfers. Once all files are saved, locate the main USD file at `<destination>/<entrypoint>`. If the user requested another format, use this file as the input to the [conversion guide](convert.md).
- Reply in the user's language with the local path to the delivered file, the dataset link (`dataset_url`), and the license.
