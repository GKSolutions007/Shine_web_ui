using Newtonsoft.Json;
using ShineWeb.BuisnessLayer;
using System;
using System.Collections.Generic;
using System.Configuration;
using System.Data;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Web;
using System.Web.Mvc;

namespace ShineWeb.Controllers
{
    public class MessageBoxController : Controller
    {
        private const int MaxFileBytes = 10 * 1024 * 1024;
        private const int MaxTextLength = 250;   // same limit as the message box (maxlength) on the page
        private static readonly HttpClient Client = new HttpClient
        {
            BaseAddress = new Uri(clsEncryptDecrypt.Decrypt(ConfigurationManager.AppSettings["apiurl"]))
        };

        private bool LoggedIn { get { return Session["LoginUserID"] != null; } }
        private int UserID { get { return Convert.ToInt32(Session["LoginUserID"]); } }
        private string CompanyCode { get { return Uri.EscapeDataString(Convert.ToString(Session["CompanyCode"])); } }

        // GET: MessageBox
        public ActionResult Index()
        {
            if (!LoggedIn) return RedirectToAction("Index", "LogOn");
            return View();
        }

        // ---------------------------------------------------------------
        // Receive
        // ---------------------------------------------------------------

        // Chat list. archived=true returns archived chats
        [HttpGet]
        public ActionResult GetConversations(bool archived = false)
        {
            return ApiGet("messagebox/conversations?UserID=" + UserID + "&Archived=" + archived);
        }

        // Users available to chat with
        [HttpGet]
        public ActionResult GetContacts(string search = "")
        {
            return ApiGet("messagebox/contacts?UserID=" + UserID + "&Search=" + Uri.EscapeDataString(search ?? ""));
        }

        // Opens (or creates) the direct chat with another user; returns ConversationID
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult StartDirectChat(int otherUserID)
        {
            return ApiGet("messagebox/direct?UserID=" + UserID + "&OtherUserID=" + otherUserID);
        }

        // Creates a group chat. memberIDs is a comma separated list of user IDs
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult CreateGroup(string title, string memberIDs)
        {
            if (!LoggedIn) return Unauthorized();
            return ApiPost("messagebox/creategroup", new
            {
                CompanyCode = Convert.ToString(Session["CompanyCode"]),
                UserID = UserID,
                Title = title,
                MemberIDs = memberIDs
            });
        }

        [HttpGet]
        public ActionResult GetParticipants(int conversationID)
        {
            return ApiGet("messagebox/participants?UserID=" + UserID + "&ConversationID=" + conversationID);
        }

        // Message history. beforeMessageID = 0 loads the latest page; pass the oldest loaded ID to load older ones
        [HttpGet]
        public ActionResult GetMessages(int conversationID, long beforeMessageID = 0, int pageSize = 50)
        {
            return ApiGet("messagebox/messages?UserID=" + UserID + "&ConversationID=" + conversationID
                          + "&BeforeMessageID=" + beforeMessageID + "&PageSize=" + pageSize);
        }

        // Polling: call every few seconds while a chat is open. Returns the latest messages
        // (with current sent/delivered/read status) and marks incoming ones as delivered.
        [HttpGet]
        public ActionResult ReceiveMessages(int conversationID, long afterMessageID = 0)
        {
            return ApiGet("messagebox/receive?UserID=" + UserID + "&ConversationID=" + conversationID
                          + "&AfterMessageID=" + afterMessageID);
        }

        // Pinned chats of the logged-in user (max 3)
        [HttpGet]
        public ActionResult GetPins()
        {
            return ApiGet("messagebox/pins?UserID=" + UserID);
        }

        // Pin / unpin: pinUserID for a direct chat, conversationID for a group. Returns the updated pin list.
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult SetPin(bool isPinned, int pinUserID = 0, int conversationID = 0)
        {
            return ApiGet("messagebox/setpin?UserID=" + UserID + "&IsPinned=" + isPinned
                          + "&PinUserID=" + pinUserID + "&ConversationID=" + conversationID);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult SetFavorite(long messageID, bool isFavorite)
        {
            return ApiGet("messagebox/setfavorite?UserID=" + UserID + "&MessageID=" + messageID
                          + "&IsFavorite=" + isFavorite);
        }

        // Favourite messages; conversationID = 0 returns favourites from all chats
        [HttpGet]
        public ActionResult GetFavorites(int conversationID = 0)
        {
            return ApiGet("messagebox/favorites?UserID=" + UserID + "&ConversationID=" + conversationID);
        }

        // Search inside one conversation; returns [{ MessageID }] newest first
        [HttpGet]
        public ActionResult SearchMessages(int conversationID, string search = "")
        {
            return ApiGet("messagebox/search?UserID=" + UserID + "&ConversationID=" + conversationID
                          + "&Search=" + Uri.EscapeDataString((search ?? "").Trim()));
        }

        [HttpGet]
        public ActionResult GetUnreadTotal()
        {
            return ApiGet("messagebox/unreadtotal?UserID=" + UserID);
        }

        // Profile image of a user from tblUsers.ImgData, used for chat avatars. 404 when there is none,
        // so the page falls back to the initials avatar. Cached by the browser for an hour.
        [HttpGet]
        public ActionResult UserImage(int userID)
        {
            if (!LoggedIn) return Unauthorized();
            DataTable dt;
            try
            {
                dt = ApiCall.ApiCallController.Executeapidatatable(
                    "messagebox/userimage?UserID=" + userID);
            }
            catch (Exception) { return HttpNotFound(); }
            if (dt == null || dt.Rows.Count == 0) return HttpNotFound();

            // ImgData arrives as base64 (varbinary column) or as a base64 / data-URL string (text column)
            string raw = Convert.ToString(dt.Rows[0]["ImgData"]).Trim();
            int comma = raw.StartsWith("data:", StringComparison.OrdinalIgnoreCase) ? raw.IndexOf(',') : -1;
            if (comma >= 0) raw = raw.Substring(comma + 1);
            byte[] bytes;
            try { bytes = Convert.FromBase64String(raw); }
            catch (FormatException) { return HttpNotFound(); }
            if (bytes.Length == 0) return HttpNotFound();

            Response.Cache.SetCacheability(HttpCacheability.Private);
            Response.Cache.SetMaxAge(TimeSpan.FromHours(1));
            return File(bytes, ImageType(bytes));
        }

        private static string ImageType(byte[] b)
        {
            if (b.Length > 3 && b[0] == 0x89 && b[1] == 0x50) return "image/png";
            if (b.Length > 3 && b[0] == 0x47 && b[1] == 0x49) return "image/gif";
            if (b.Length > 11 && b[8] == 0x57 && b[9] == 0x45 && b[10] == 0x42 && b[11] == 0x50) return "image/webp";
            if (b.Length > 1 && b[0] == 0x42 && b[1] == 0x4D) return "image/bmp";
            return "image/jpeg";
        }

        // Streams an attachment. Images open inline unless download=true; other files always download.
        [HttpGet]
        public ActionResult DownloadAttachment(int attachmentID, bool download = false)
        {
            if (!LoggedIn) return Unauthorized();
            DataTable dt;
            byte[] data;
            try
            {
                dt = ApiCall.ApiCallController.Executeapidatatable(
                    "messagebox/attachment?UserID=" + UserID + "&AttachmentID=" + attachmentID);
                if (dt == null || dt.Rows.Count == 0) return Error(404, "File not found or it was deleted.");
                data = Convert.FromBase64String(Convert.ToString(dt.Rows[0]["FileData"]));
            }
            catch (Exception)
            {
                // JSON error instead of an IIS error page, so the chat page can show the reason
                return Error(502, "Could not download the file. Please try again.");
            }
            string name = Convert.ToString(dt.Rows[0]["FileName"]);
            string type = Convert.ToString(dt.Rows[0]["ContentType"]);
            if (string.IsNullOrEmpty(type)) type = MimeMapping.GetMimeMapping(name);

            if (!download && type.StartsWith("image/", StringComparison.OrdinalIgnoreCase)) return File(data, type);
            return File(data, type, name);
        }

        // ---------------------------------------------------------------
        // Send
        // ---------------------------------------------------------------

        // Sends a text message and/or one file (multipart/form-data: conversationID, messageText, file)
        [HttpPost]
        [ValidateAntiForgeryToken]
        [ValidateInput(false)]   // chat text may contain < and >; it is stored as-is and HTML-escaped when shown
        public ActionResult SendMessage(int conversationID, string messageText, HttpPostedFileBase file, long? replyToMessageID = null)
        {
            if (!LoggedIn) return Unauthorized();
            bool hasFile = file != null && file.ContentLength > 0;
            if (!hasFile && string.IsNullOrWhiteSpace(messageText)) return Error(400, "Message is empty.");
            if (messageText != null && messageText.Trim().Length > MaxTextLength)
                return Error(400, "Message can be at most " + MaxTextLength + " characters.");
            if (hasFile && file.ContentLength > MaxFileBytes) return Error(400, "Attachment is larger than 10 MB.");

            string base64 = null;
            if (hasFile)
            {
                using (var ms = new MemoryStream())
                {
                    file.InputStream.CopyTo(ms);
                    base64 = Convert.ToBase64String(ms.ToArray());
                }
            }

            return ApiPost("messagebox/send", new
            {
                CompanyCode = Convert.ToString(Session["CompanyCode"]),
                UserID = UserID,
                ConversationID = conversationID,
                MessageText = messageText,
                FileName = hasFile ? Path.GetFileName(file.FileName) : null,
                ContentType = hasFile ? file.ContentType : null,
                FileBase64 = base64,
                ReplyToMessageID = replyToMessageID
            });
        }

        // Forwards one attachment to one or more users. toUserIDs is a comma separated list of user IDs.
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult ForwardAttachment(int attachmentID, string toUserIDs)
        {
            if (!LoggedIn) return Unauthorized();
            // keep only numeric IDs so nothing else reaches the procedure
            var ids = (toUserIDs ?? "").Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(s => s.Trim()).Where(s => { int n; return int.TryParse(s, out n); }).Distinct().ToArray();
            if (ids.Length == 0) return Error(400, "Select at least one user to forward to.");
            if (ids.Length > 50) return Error(400, "You can forward to at most 50 users at a time.");
            return ApiPost("messagebox/forward", new
            {
                CompanyCode = Convert.ToString(Session["CompanyCode"]),
                UserID = UserID,
                AttachmentID = attachmentID,
                ToUserIDs = string.Join(",", ids)
            });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult MarkRead(int conversationID)
        {
            return ApiGet("messagebox/markread?UserID=" + UserID + "&ConversationID=" + conversationID);
        }

        // Only the sender can delete their own message
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult DeleteMessage(long messageID)
        {
            return ApiGet("messagebox/delete?UserID=" + UserID + "&MessageID=" + messageID);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult ArchiveConversation(int conversationID, bool isArchived)
        {
            return ApiGet("messagebox/archive?UserID=" + UserID + "&ConversationID=" + conversationID
                          + "&IsArchived=" + isArchived);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult ClearConversation(int conversationID)
        {
            return ApiGet("messagebox/clear?UserID=" + UserID + "&ConversationID=" + conversationID);
        }

        // ---------------------------------------------------------------
        // Helpers: the API returns a DataTable serialized as a JSON string; pass that JSON to the browser as-is
        // ---------------------------------------------------------------
        private ActionResult ApiGet(string url)
        {
            if (!LoggedIn) return Unauthorized();
            try
            {
                HttpResponseMessage res = Client.GetAsync(url).Result;
                return Relay(res);
            }
            catch (Exception)
            {
                return Error(502, "Message service is not reachable.");
            }
        }

        private ActionResult ApiPost(string url, object body)
        {
            try
            {
                var content = new StringContent(JsonConvert.SerializeObject(body), Encoding.UTF8, "application/json");
                HttpResponseMessage res = Client.PostAsync(url, content).Result;
                return Relay(res);
            }
            catch (Exception)
            {
                return Error(502, "Message service is not reachable.");
            }
        }

        private ActionResult Relay(HttpResponseMessage res)
        {
            string body = res.Content.ReadAsStringAsync().Result;
            if (!res.IsSuccessStatusCode)
            {
                string msg = "Request failed.";
                try
                {
                    var token = Newtonsoft.Json.Linq.JObject.Parse(body)["Message"];
                    if (token != null) msg = token.ToString();
                }
                catch { }
                return Error((int)res.StatusCode, msg);
            }
            string json = JsonConvert.DeserializeObject<string>(body);   // unwrap the JSON string
            return Content(string.IsNullOrEmpty(json) ? "[]" : json, "application/json");
        }

        private ActionResult Unauthorized() { return Error(401, "Session expired. Please log in again."); }

        private ActionResult Error(int status, string message)
        {
            Response.StatusCode = status;
            Response.TrySkipIisCustomErrors = true;
            return Json(new { error = message }, JsonRequestBehavior.AllowGet);
        }
    }
}