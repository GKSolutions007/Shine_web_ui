/* Message Box - chat page logic. Requires jQuery.
   All data goes through the MVC MessageBoxController (session based), which calls the Web API
   api/messagebox/* and the uspMsg* stored procedures. URLs come from window.MB_URLS (set in Index.cshtml). */
(function ($) {
    'use strict';

    var URLS = window.MB_URLS || {};
    var ME_ID = +(window.LoginUserID || 0);
    var POLL_MS = 3000;          // active chat: new messages + tick updates
    var LIST_POLL_MS = 15000;    // chat list: unread counts, new chats
    var PAGE_SIZE = 50;
    var MAX_FILE = 10 * 1024 * 1024;
    var MAX_TEXT = 250;          // message length limit (same check in MessageBoxController.SendMessage)

    var palette = ['#2563EB', '#7C3AED', '#0891B2', '#D97706', '#DB2777', '#059669', '#DC2626', '#4F46E5'];
    var emojis = ['😀', '😁', '😂', '🤣', '😊', '😍', '😘', '😎', '🤔', '😢', '😭', '😡', '👍', '👎', '👏', '🙏',
        '💪', '🔥', '🎉', '✅', '❌', '⚠️', '⭐', '💯', '❤️', '💙', '📎', '📞', '📅', '📦', '🚚', '💰'];

    // ------------------------------------------------------------------
    // State
    //   chats   : sidebar entries. id 'u<UserID>' for a direct chat, 'g<ConversationID>' for a group
    //   messages: chatId -> array of messages loaded from the server (ascending MessageID)
    // ------------------------------------------------------------------
    var chats = [];
    var messages = {};
    var pins = [];               // [{ userId, convId }] in pin order, max 3
    var MAX_PINS = 3;
    var favPending = {};         // MessageID -> favourite value being saved
    var state = {
        activeId: null, tab: 'all', query: '', pendingFile: null, replyTo: null, forwardAtt: null,
        lastListHtml: null, lastMsgHtml: null, lastInfoHtml: null, animIds: [],
        // in-chat search: q = term, ids = matching MessageIDs newest first, idx = current match
        find: { open: false, q: '', ids: [], idx: -1, timer: null, req: 0 },
        pollTimer: null, listTimer: null, polling: false, loadingOlder: false, sending: 0, tempId: 0
    };

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------
    // HTML-escapes text for element content and attribute values (quotes included)
    var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    function esc(s) { return (s == null ? '' : String(s)).replace(/[&<>"']/g, function (ch) { return ESC_MAP[ch]; }); }
    function byId(id) { return chats.filter(function (c) { return c.id === id; })[0]; }
    function byConv(cid) { return chats.filter(function (c) { return c.convId === cid; })[0]; }
    function msgsOf(id) { return messages[id] || (messages[id] = []); }
    function colorFor(n) { return palette[Math.abs(+n || 0) % palette.length]; }
    function token() { return $('input[name="__RequestVerificationToken"]').first().val(); }
    function lastServerId(id) {
        var l = msgsOf(id), max = 0;
        for (var i = 0; i < l.length; i++) if (l[i].id > max) max = l[i].id;   // temp ids are negative
        return max;
    }
    function oldestServerId(id) {
        var l = msgsOf(id);
        for (var i = 0; i < l.length; i++) if (l[i].id > 0) return l[i].id;
        return 0;
    }
    function initials(n) {
        var p = $.trim(n || '').split(/\s+/);
        if (!p[0]) return '?';
        return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
    }

    var avatarCache = {};
    function avatar(c) {
        var key = c.color + '|' + c.name + '|' + c.type;
        if (avatarCache[key]) return avatarCache[key];
        var glyph = c.type === 'group'
            ? '<g fill="#fff"><circle cx="40" cy="38" r="9"/><circle cx="62" cy="40" r="7" opacity=".85"/><path d="M24 66c0-9 7-15 16-15s16 6 16 15z"/><path d="M58 53c8 0 14 5 14 13H62c0-5-1.5-9-4-13z" opacity=".85"/></g>'
            : '<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="38" font-weight="600" fill="#fff">' + esc(initials(c.name)) + '</text>';
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="' + c.color + '"/>' + glyph + '</svg>';
        return (avatarCache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    }

    // Profile photo from tblUsers.ImgData (MessageBox/UserImage); falls back to the initials avatar
    var failedPhotos = {};
    function photoOf(c) {
        if (c && c.type !== 'group' && c.hasImage && c.userId && URLS.userImage) {
            var url = URLS.userImage + '?userID=' + encodeURIComponent(c.userId);
            if (!failedPhotos[url]) return url;
        }
        return avatar(c);
    }
    function imgTag(c) {
        return '<img src="' + esc(photoOf(c)) + '" data-fallback="' + esc(avatar(c)) + '" alt="">';
    }
    function setImg($img, c) { $img.attr('src', photoOf(c)).attr('data-fallback', avatar(c)); }

    // Short two-tone ring for new incoming messages (Web Audio, no sound file needed)
    function ring() {
        if (typeof window.appPlayMsgRing === 'function') window.appPlayMsgRing();
    }

    function downloadUrl(att) {
        return att.id != null ? attachmentUrl(att.id) + '&download=true' : att.url;
    }
    // data-dl-* attributes are picked up by the click handler in init, which calls downloadAttachment()
    function dlAttrs(att) {
        return ' href="' + esc(downloadUrl(att)) + '" download="' + esc(att.name) + '" data-dl-url="' + esc(downloadUrl(att)) +
            '" data-dl-name="' + esc(att.name) + '"';
    }
    function downloadLink(att, cls) {
        return '<a class="' + cls + '"' + dlAttrs(att) + ' title="Download" aria-label="Download ' + esc(att.name) + '">' +
            '<i class="fa-solid fa-download"></i></a>';
    }
    function fileCard(att, highlight) {
        return '<a class="mb-attach text-reset text-decoration-none"' + dlAttrs(att) + ' title="Download">' +
            '<span class="mb-file-ico"><i class="fa-regular ' + fileIcon(att.name) + '"></i></span>' +
            '<div class="flex-grow-1"><div class="mb-file-name">' + (highlight ? hl(att.name) : esc(att.name)) + '</div><div class="mb-file-size">' + esc(att.size) + '</div></div>' +
            '<span class="mb-file-dl"><i class="fa-solid fa-download"></i></span></a>';
    }

    // Message text with clickable links (http://, https:// and www.) plus search highlighting.
    // Only http/https links are made clickable; they open in a new tab / the system browser.
    var URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
    function richText(text) {
        if (!text) return '';
        var out = '', last = 0, m;
        URL_RE.lastIndex = 0;
        while ((m = URL_RE.exec(text)) !== null) {
            var url = m[0].replace(/[.,;:!?)\]}]+$/, '');          // leave trailing punctuation outside the link
            if (!url) continue;
            var href = /^www\./i.test(url) ? 'https://' + url : url;
            out += hl(text.slice(last, m.index)) +
                '<a class="mb-link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer nofollow">' + hl(url) + '</a>';
            last = m.index + url.length;
            URL_RE.lastIndex = last;
        }
        return out + hl(text.slice(last));
    }

    // HTML-escapes text and wraps the current in-chat search term in <mark> (case-insensitive)
    function hl(text) {
        var q = state.find.q;
        if (!q || !text) return esc(text);
        var re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), out = '', last = 0, m;
        while ((m = re.exec(text)) !== null) {
            out += esc(text.slice(last, m.index)) + '<mark class="mb-hl">' + esc(m[0]) + '</mark>';
            last = m.index + m[0].length;
            if (!m[0].length) re.lastIndex++;
        }
        return out + esc(text.slice(last));
    }

    // Downloads an attachment. The page runs inside the Android app's WebView, which ignores normal
    // download links, so the file is fetched with XHR and handed to the app's Android.downloadExcel
    // bridge (base64 + file name), the same bridge the Spot Sales report uses. In a normal browser it
    // is saved through a temporary blob link.
    var downloading = {};
    function downloadAttachment(url, name) {
        if (!url || downloading[url]) return;
        if (url.indexOf('blob:') === 0) { saveBlobUrl(url, name); return; }   // not uploaded yet: local copy
        downloading[url] = true;
        toast('Downloading ' + name + '…');
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'blob';
        xhr.onload = function () {
            delete downloading[url];
            var blob = xhr.response;
            if (xhr.status === 401) { window.location.href = URLS.login || '/LogOn/Index'; return; }
            if (xhr.status !== 200 || !blob) { readError(blob, function (m) { toast(m || 'Could not download the file.'); }); return; }
            if (/text\/html/i.test(blob.type || '')) { toast('Session expired. Please log in again.'); return; }
            saveBlob(blob, name);
        };
        xhr.onerror = function () { delete downloading[url]; toast('Could not download the file. Check your connection.'); };
        xhr.send();
    }
    function readError(blob, cb) {
        if (!blob || !blob.size) { cb(''); return; }
        var r = new FileReader();
        r.onload = function () { try { cb(JSON.parse(r.result).error || ''); } catch (e) { cb(''); } };
        r.onerror = function () { cb(''); };
        r.readAsText(blob);
    }
    function hasAndroidBridge() { return !!(window.Android && typeof window.Android.downloadExcel === 'function'); }
    function saveBlob(blob, name) {
        if (hasAndroidBridge()) {
            var r = new FileReader();
            r.onloadend = function () {
                try {
                    window.Android.downloadExcel(String(r.result).split(',')[1], name);
                    toast('Saved ' + name);
                } catch (e) { toast('Could not save the file on this device.'); }
            };
            r.readAsDataURL(blob);
            return;
        }
        var url = URL.createObjectURL(blob);
        saveBlobUrl(url, name);
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    }
    function saveBlobUrl(url, name) {
        if (hasAndroidBridge()) {
            var x = new XMLHttpRequest();
            x.open('GET', url, true); x.responseType = 'blob';
            x.onload = function () { saveBlob(x.response, name); };
            x.send();
            return;
        }
        var a = document.createElement('a');
        a.href = url; a.download = name || 'file'; a.style.display = 'none';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }

    function toDate(v) { return v instanceof Date ? v : new Date(v); }
    function clock(v) { return toDate(v).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
    function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
    function dayLabel(v) {
        var d = toDate(v), diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
        if (diff === 0) return 'Today';
        if (diff === 1) return 'Yesterday';
        if (diff > 1 && diff < 7) return d.toLocaleDateString([], { weekday: 'long' });
        return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
    }
    function listTime(v) {
        if (!v) return '';
        var l = dayLabel(v);
        if (l === 'Today') return clock(v);
        if (l === 'Yesterday') return l;
        return toDate(v).toLocaleDateString([], { day: '2-digit', month: 'short' });
    }
    function presence(c) {
        if (c.type === 'group') return c.members && c.members.length ? c.members.length + ' members' : 'Group';
        return c.phone || '';
    }
    function fileIcon(name) {
        var e = ((name || '').split('.').pop() || '').toLowerCase();
        if (e === 'pdf') return 'fa-file-pdf';
        if (/^(xls|xlsx|csv)$/.test(e)) return 'fa-file-excel';
        if (/^(doc|docx)$/.test(e)) return 'fa-file-word';
        if (/^(zip|rar|7z)$/.test(e)) return 'fa-file-zipper';
        return 'fa-file-lines';
    }
    function fmtSize(b) { b = +b || 0; return b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB'; }
    function attachmentUrl(aid) { return (URLS.attachment || '/MessageBox/DownloadAttachment') + '?attachmentID=' + encodeURIComponent(aid); }

    // ------------------------------------------------------------------
    // Server calls
    // ------------------------------------------------------------------
    function parseRows(data) {
        if (typeof data === 'string') { try { data = JSON.parse(data || '[]'); } catch (e) { data = []; } }
        return $.isArray(data) ? data : [];
    }
    function apiGet(url, data) {
        return $.ajax({ url: url, type: 'GET', data: data, dataType: 'json', cache: false }).then(parseRows, handleFail);
    }
    function apiPost(url, data) {
        data = $.extend({ __RequestVerificationToken: token() }, data);
        return $.ajax({ url: url, type: 'POST', data: data, dataType: 'json' }).then(parseRows, handleFail);
    }
    function handleFail(xhr) {
        if (xhr && xhr.status === 401) { window.location.href = URLS.login || '/LogOn/Index'; }
        var msg = (xhr && xhr.responseJSON && (xhr.responseJSON.error || xhr.responseJSON.Message)) || 'Request failed. Please try again.';
        return $.Deferred().reject(msg).promise();
    }
    // updates the unread badge on the bottom-nav Messages tab (defined in _LayoutBT5)
    function refreshNavBadge() { if (typeof window.appRefreshUnreadBadge === 'function') window.appRefreshUnreadBadge(); }

    function toast(msg) {
        var $t = $('#mbToast');
        if (!$t.length) $t = $('<div id="mbToast" class="mb-toast" role="alert"></div>').appendTo('#mbApp');
        $t.text(msg).addClass('show');
        clearTimeout(toast.timer);
        toast.timer = setTimeout(function () { $t.removeClass('show'); }, 3500);
    }

    // server message row -> view model
    function toMessage(r) {
        var mine = +r.SenderUserID === ME_ID;
        var att = null;
        if (r.AttachmentID != null && !r.IsDeleted) {
            var isImg = /^image\//i.test(r.ContentType || '') || r.MessageType === 'IMAGE';
            att = { id: r.AttachmentID, name: r.FileName || 'file', size: fmtSize(r.FileSize), kind: isImg ? 'image' : 'file', url: attachmentUrl(r.AttachmentID) };
        }
        return {
            id: +r.MessageID,
            from: mine ? 'me' : +r.SenderUserID,
            senderName: r.SenderName || '',
            text: r.MessageText || '',
            time: r.SentOn,
            status: mine ? (r.Status || 'sent') : null,
            deleted: r.IsDeleted === true || r.IsDeleted === 1 || r.IsDeleted === 'True',
            forwarded: r.IsForwarded === true || r.IsForwarded === 1 || r.IsForwarded === 'True',
            // a star the user just toggled wins over an older value from a poll that was already in flight
            favorite: favPending.hasOwnProperty(+r.MessageID) ? favPending[+r.MessageID]
                : (r.IsFavorite === true || r.IsFavorite === 1 || r.IsFavorite === 'True'),
            reply: r.ReplyToMessageID != null ? {
                id: +r.ReplyToMessageID,
                mine: +r.ReplySenderID === ME_ID,
                senderName: r.ReplySenderName || '',
                text: r.ReplyText || '',
                fileName: r.ReplyFileName || '',
                kind: r.ReplyMessageType === 'IMAGE' ? 'image' : (r.ReplyMessageType === 'FILE' ? 'file' : '')
            } : null,
            attachment: att
        };
    }

    // Everything that changes how a bubble looks, except the tick status
    function contentKey(m) {
        return [m.id, m.text, m.deleted, m.forwarded, !!m.favorite, String(m.time),
        m.attachment ? m.attachment.id + '|' + m.attachment.url : '',
        m.reply ? m.reply.id + '|' + m.reply.text + '|' + m.reply.fileName : ''].join('\u0001');
    }

    // Adds or updates messages by id and keeps the list sorted. Returns what changed so the caller
    // only touches the DOM when needed: { incoming, added: [ids], content: bool, status: [ids] }
    function upsertMessages(chatId, rows) {
        var list = msgsOf(chatId), res = { incoming: 0, added: [], content: false, status: [] };
        $.each(rows, function (_, r) {
            var m = toMessage(r), found = false;
            for (var i = 0; i < list.length; i++) {
                if (list[i].id !== m.id) continue;
                found = true;
                if (contentKey(list[i]) !== contentKey(m)) res.content = true;
                else if (list[i].status !== m.status) res.status.push(m.id);
                list[i] = m;
                break;
            }
            if (!found) {
                list.push(m);
                res.added.push(m.id);
                res.content = true;
                if (m.from !== 'me') res.incoming++;
            }
        });
        if (res.added.length) {
            list.sort(function (a, b) {
                if (a.id < 0 || b.id < 0) return (a.id < 0) - (b.id < 0);   // unsent (temp) messages stay last
                return a.id - b.id;
            });
        }
        return res;
    }

    // ------------------------------------------------------------------
    // Loading the chat list: contacts (tblUsers) + conversations
    // ------------------------------------------------------------------
    function contactEntry(row) {
        var uid = +row.UserID;
        return {
            id: 'u' + uid, userId: uid, convId: row.ConversationID != null ? +row.ConversationID : null,
            type: 'direct', name: $.trim(row.UserName || '') || ('User ' + uid), phone: $.trim(row.Mobilenumber || ''),
            hasImage: row.HasImage === true || row.HasImage === 1 || row.HasImage === 'True',
            color: colorFor(uid), archived: false, unread: 0, last: null
        };
    }

    function applyConversations(rows, archived) {
        $.each(rows, function (_, r) {
            var cid = +r.ConversationID, c;
            if (r.ConversationType === 'G') {
                c = byId('g' + cid);
                if (!c) {
                    c = { id: 'g' + cid, convId: cid, type: 'group', name: r.Title || 'Group', color: colorFor(cid), members: [] };
                    chats.push(c);
                }
                c.name = r.Title || c.name;
            } else {
                c = byId('u' + (+r.OtherUserID));
                if (!c) {   // user not in the contact list any more; still show the chat
                    c = contactEntry({ UserID: r.OtherUserID, UserName: r.Title, ConversationID: cid });
                    chats.push(c);
                }
                c.convId = cid;
            }
            c.archived = archived;
            c.unread = c.id === state.activeId ? 0 : (+r.UnreadCount || 0);
            c.last = r.LastMessageID != null ? {
                text: r.LastMessage || '', time: r.LastMessageTime, mine: +r.LastSenderID === ME_ID
            } : null;
        });
    }

    function loadConversations() {
        return $.when(
            apiGet(URLS.conversations, { archived: false }),
            apiGet(URLS.conversations, { archived: true })
        ).then(function (active, archived) {
            applyConversations(active, false);
            applyConversations(archived, true);
        });
    }

    function loadAll() {
        $list.html('<div class="mb-empty"><i class="fa-solid fa-spinner fa-spin"></i>Loading chats…</div>');
        apiGet(URLS.contacts, { search: '' })
            .then(function (rows) {
                chats = $.map(rows, function (r) { return r && r.UserID != null ? contactEntry(r) : null; });
                // pins are optional: if they cannot load, the chat list still shows (just unpinned)
                var pinLoad = apiGet(URLS.pins).then(applyPins, function () { return $.Deferred().resolve().promise(); });
                return $.when(loadConversations(), pinLoad);
            })
            .done(function () {
                renderList();
                var first = visibleChats()[0];
                if (first && window.matchMedia('(min-width: 768px)').matches) openChat(first.id);
                startListPolling();
            })
            .fail(function (msg) {
                $list.html('<div class="mb-empty"><i class="fa-solid fa-triangle-exclamation"></i>' + esc(msg) +
                    '<div class="mt-2"><button type="button" class="btn btn-sm btn-outline-primary" id="mbRetry">Retry</button></div></div>');
            });
    }

    // ------------------------------------------------------------------
    // Rendering
    // ------------------------------------------------------------------
    var $app, $list, $msgs, $typing, $input, $send;

    function summaryOf(c) {
        var l = msgsOf(c.id), m = null;
        for (var i = l.length - 1; i >= 0; i--) { m = l[i]; break; }
        if (m) {
            var t = m.deleted ? 'This message was deleted' : (m.attachment ? '📎 ' + m.attachment.name : m.text);
            return { text: t || 'Attachment', time: m.time, mine: m.from === 'me' };
        }
        return c.last;
    }
    function previewText(s) {
        if (!s) return 'Start a conversation';
        return (s.mine ? 'You: ' : '') + (s.text || '');
    }

    function visibleChats() {
        var q = state.query.toLowerCase();
        return chats.filter(function (c) {
            if (q && c.name.toLowerCase().indexOf(q) < 0 && (c.phone || '').toLowerCase().indexOf(q) < 0 &&
                previewText(summaryOf(c)).toLowerCase().indexOf(q) < 0) return false;
            switch (state.tab) {
                case 'unread': return !c.archived && c.unread > 0;
                case 'groups': return !c.archived && c.type === 'group';
                case 'archived': return c.archived;
                default: return !c.archived;
            }
        }).sort(function (a, b) {
            var pa = pinIndex(a), pb = pinIndex(b);
            if (pa !== pb) return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);   // pinned chats first, in pin order
            var sa = summaryOf(a), sb = summaryOf(b);
            var byTime = (sb ? toDate(sb.time) : 0) - (sa ? toDate(sa.time) : 0);
            return byTime || a.name.localeCompare(b.name);   // chats with messages first, then A-Z
        });
    }

    // Position of a chat in the pin list (0-2), or -1 when it is not pinned
    function pinIndex(c) {
        for (var i = 0; i < pins.length; i++) {
            if (c.type === 'group' ? pins[i].convId === c.convId : pins[i].userId === c.userId) return i;
        }
        return -1;
    }
    function applyPins(rows) {
        pins = $.map(rows, function (r) {
            return { userId: r.PinUserID != null ? +r.PinUserID : null, convId: r.ConversationID != null ? +r.ConversationID : null };
        });
    }

    function togglePin(c) {
        if (!c) return;
        var pinned = pinIndex(c) >= 0;
        if (!pinned && pins.length >= MAX_PINS) { toast('You can pin up to ' + MAX_PINS + ' chats. Unpin a chat first.'); return; }
        var data = { isPinned: !pinned };
        if (c.type === 'group') data.conversationID = c.convId; else data.pinUserID = c.userId;
        apiPost(URLS.setPin, data)
            .done(function (rows) {
                applyPins(rows);
                renderList(); renderHeader();
                toast(pinned ? 'Chat unpinned' : 'Chat pinned');
            })
            .fail(toast);
    }

    function renderList() {
        if (state.tab === 'favorites') { renderFavoritesTab(); updateUnreadTab(); return; }
        var items = visibleChats(), html;
        if (!items.length) {
            html = '<div class="mb-empty"><i class="fa-regular fa-comments"></i>No conversations found</div>';
        } else {
            html = (items.map(function (c) {
                var s = summaryOf(c), n = c.unread || 0, pinned = pinIndex(c) >= 0;
                return '<div class="mb-contact' + (c.id === state.activeId ? ' active' : '') + (n ? ' unread' : '') + (pinned ? ' pinned' : '') + '" data-id="' + esc(c.id) + '" tabindex="0">' +
                    '<div class="mb-avatar">' + imgTag(c) + '</div>' +
                    '<div class="mb-contact-body">' +
                    '<div class="mb-contact-row"><span class="mb-contact-name">' + esc(c.name) + '</span><span class="mb-contact-time">' + (s ? listTime(s.time) : '') + '</span></div>' +
                    '<div class="mb-contact-row"><span class="mb-contact-last">' + esc(previewText(s)) + '</span>' +
                    (n ? '<span class="mb-unread">' + n + '</span>' : '') +
                    '<button type="button" class="mb-pin-btn' + (pinned ? ' on' : '') + '" title="' + (pinned ? 'Unpin chat' : 'Pin chat') +
                    '" aria-label="' + (pinned ? 'Unpin ' : 'Pin ') + esc(c.name) + '" aria-pressed="' + pinned + '"><i class="fa-solid fa-thumbtack"></i></button>' +
                    '</div></div></div>';
            }).join(''));
        }
        // rewriting identical HTML re-creates the avatar images and makes the list flicker
        if (html !== state.lastListHtml) { $list.html(html); state.lastListHtml = html; }
        updateUnreadTab();
    }

    function updateUnreadTab() {
        var total = chats.filter(function (c) { return !c.archived && c.unread > 0; }).length;
        $('#mbTabUnread .mb-badge-n').text(total ? '(' + total + ')' : '');
    }

    // ------------------------------------------------------------------
    // Favourites tab in the chat list: favourite messages from all chats.
    // Loaded when the tab opens and after a star changes; the search box filters them.
    // ------------------------------------------------------------------
    function loadFavoritesTab() {
        var req = (state.sideFavReq = (state.sideFavReq || 0) + 1);
        if (!state.sideFavs) setListHtml('<div class="mb-empty"><i class="fa-solid fa-spinner fa-spin"></i>Loading favourites…</div>');
        apiGet(URLS.favorites, { conversationID: 0 })
            .done(function (rows) {
                if (req !== state.sideFavReq) return;
                state.sideFavs = rows;
                if (state.tab === 'favorites') renderFavoritesTab();
            })
            .fail(function (msg) {
                if (req === state.sideFavReq && state.tab === 'favorites')
                    setListHtml('<div class="mb-empty"><i class="fa-solid fa-triangle-exclamation"></i>' + esc(msg) + '</div>');
            });
    }

    function renderFavoritesTab() {
        if (!state.sideFavs) { loadFavoritesTab(); return; }
        var q = state.query.toLowerCase();
        var rows = state.sideFavs.filter(function (r) {
            if (!q) return true;
            return [r.MessageText, r.FileName, r.SenderName, r.ChatTitle].join('\u0001').toLowerCase().indexOf(q) >= 0;
        });
        setListHtml(rows.length
            ? rows.map(function (r) { return favItemHtml(r, true); }).join('')
            : '<div class="mb-empty"><i class="fa-regular fa-star"></i>' +
            (q ? 'No favourites match your search.' : 'No favourite messages yet.<br><small>Tap the ☆ next to a message to add it.</small>') + '</div>');
    }

    function setListHtml(html) {
        if (html !== state.lastListHtml) { $list.html(html); state.lastListHtml = html; }
    }

    function statusIcon(m) {
        if (m.from !== 'me') return '';
        if (m.status === 'sending') return '<i class="fa-regular fa-clock" title="Sending"></i>';
        if (m.status === 'sent') return '<i class="fa-solid fa-check" title="Sent"></i>';
        if (m.status === 'delivered') return '<i class="fa-solid fa-check-double" title="Delivered"></i>';
        return '<i class="fa-solid fa-check-double read" title="Read"></i>';
    }

    function senderContact(m) {
        var c = byId('u' + m.from);
        return c || { name: m.senderName || 'User', color: colorFor(m.from), type: 'direct' };
    }

    // short text describing a message, for the reply bar and quoted replies
    function snippet(text, fileName, kind) {
        if (text) return { icon: '', text: text };
        if (kind === 'image') return { icon: 'fa-regular fa-image', text: fileName || 'Photo' };
        if (fileName) return { icon: 'fa-regular fa-file', text: fileName };
        return { icon: '', text: 'Message' };
    }
    function quoteHtml(rp) {
        var s = snippet(rp.text, rp.fileName, rp.kind);
        var who = rp.mine ? 'You' : (rp.senderName || 'User');
        return '<div class="mb-quote" data-goto="' + rp.id + '" role="button" tabindex="0" title="Go to message">' +
            '<div class="mb-quote-name">' + esc(who) + '</div>' +
            '<div class="mb-quote-text">' + (s.icon ? '<i class="' + s.icon + ' me-1"></i>' : '') + esc(s.text) + '</div></div>';
    }

    function messageHtml(m, first, group) {
        var out = m.from === 'me', body = '';
        if (m.deleted) {
            body = '<div class="mb-text mb-deleted"><i class="fa-solid fa-ban me-1"></i>This message was deleted</div>';
        } else {
            if (m.forwarded) body += '<div class="mb-fwd-label"><i class="fa-solid fa-share me-1"></i>Forwarded</div>';
            if (m.reply) body += quoteHtml(m.reply);
            if (m.attachment) {
                if (m.attachment.kind === 'image') {
                    body += '<div class="mb-img-wrap"><img class="mb-img" src="' + esc(m.attachment.url) + '" alt="' + esc(m.attachment.name) + '">' +
                        downloadLink(m.attachment, 'mb-img-dl') + '</div>';
                } else {
                    body += fileCard(m.attachment, true);
                }
            }
            if (m.text) body += '<div class="mb-text">' + richText(m.text) + '</div>';
        }
        var sc = out ? null : senderContact(m);
        var showName = !out && group && first;
        var live = !m.deleted && m.id > 0;
        var canDelete = out && live;                                    // only the sender can delete
        var canForward = live && m.attachment && m.attachment.id != null;
        var actions = live
            ? '<div class="mb-msg-acts">' +
            '<button class="mb-msg-act mb-msg-reply" type="button" title="Reply" aria-label="Reply"><i class="fa-solid fa-reply"></i></button>' +
            '<button class="mb-msg-act mb-msg-star' + (m.favorite ? ' on' : '') + '" type="button" title="' + (m.favorite ? 'Remove from favourites' : 'Add to favourites') +
            '" aria-label="' + (m.favorite ? 'Remove from favourites' : 'Add to favourites') + '" aria-pressed="' + (m.favorite ? 'true' : 'false') + '">' +
            '<i class="' + (m.favorite ? 'fa-solid' : 'fa-regular') + ' fa-star"></i></button>' +
            (canForward ? '<button class="mb-msg-act mb-msg-fwd" type="button" title="Forward" aria-label="Forward attachment"><i class="fa-solid fa-share"></i></button>' : '') +
            (canDelete ? '<button class="mb-msg-act mb-msg-del" type="button" title="Delete message" aria-label="Delete message"><i class="fa-regular fa-trash-can"></i></button>' : '') +
            '</div>'
            : '';
        var isCurrent = state.find.idx >= 0 && state.find.ids[state.find.idx] === m.id;
        return '<div class="mb-msg ' + (out ? 'out' : 'in') + (first ? ' first' : '') + (isCurrent ? ' mb-match-current' : '') + '" data-mid="' + m.id + '">' +
            (!out ? '<div class="mb-msg-av">' + (first ? imgTag(sc) : '') + '</div>' : '') +
            '<div class="mb-bubble">' + (showName ? '<div class="mb-sender">' + esc(sc.name) + '</div>' : '') + body +
            '<div class="mb-meta">' + (m.favorite && !m.deleted ? '<i class="fa-solid fa-star mb-fav-mark" title="Favourite"></i>' : '') +
            '<span>' + clock(m.time) + '</span><span class="mb-tick">' + statusIcon(m) + '</span></div></div>' +
            actions +
            '</div>';
    }

    function buildMessagesHtml(c) {
        var list = msgsOf(c.id), html = '', lastDay = '', prev = null;
        $.each(list, function (_, m) {
            var d = dayLabel(m.time);
            if (d !== lastDay) { html += '<div class="mb-date-sep"><span>' + esc(d) + '</span></div>'; lastDay = d; prev = null; }
            html += messageHtml(m, !prev || prev.from !== m.from, c.type === 'group');
            prev = m;
        });
        if (!list.length) html = '<div class="mb-empty" style="margin:auto"><i class="fa-regular fa-comment-dots"></i>No messages yet. Say hello!</div>';
        return html;
    }

    // Updates only the tick icons of the given messages, without rebuilding the conversation
    function patchStatus(ids) {
        var c = byId(state.activeId); if (!c) return;
        $.each(ids, function (_, id) {
            var m = msgsOf(c.id).filter(function (x) { return x.id === id; })[0];
            if (m) $msgs.find('.mb-msg[data-mid="' + id + '"] .mb-tick').html(statusIcon(m));
        });
        state.lastMsgHtml = buildMessagesHtml(c);   // keep the comparison copy in sync with the DOM
    }

    function renderMessages(mode) {   // mode: 'bottom' (default), 'keep', 'older'
        var c = byId(state.activeId); if (!c) return;
        var el = $msgs[0], oldHeight = el.scrollHeight, oldTop = el.scrollTop;
        var nearBottom = oldHeight - oldTop - el.clientHeight < 80;
        var html = buildMessagesHtml(c);

        // Rebuilding identical HTML re-created every bubble and image and replayed the entry
        // animation on each poll, which made the conversation blink. Skip it when nothing changed.
        if (html === state.lastMsgHtml) { state.animIds = []; return; }
        state.lastMsgHtml = html;
        $msgs.html(html);
        // the entry animation plays only for messages that just arrived or were just sent
        $.each(state.animIds, function (_, id) { $msgs.find('.mb-msg[data-mid="' + id + '"]').addClass('mb-anim'); });
        state.animIds = [];

        if (mode === 'older') el.scrollTop = el.scrollHeight - oldHeight + oldTop;   // keep position after prepending
        else if (mode === 'keep' && !nearBottom) el.scrollTop = oldTop;
        else scrollBottom(mode !== 'keep');
    }

    function scrollBottom(instant) {
        var el = $msgs[0];
        if (instant) { $msgs.css('scroll-behavior', 'auto'); el.scrollTop = el.scrollHeight; $msgs.css('scroll-behavior', ''); }
        else el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }

    function renderHeader() {
        var c = byId(state.activeId); if (!c) return;
        setImg($('#mbHeadAvatar'), c);
        $('#mbHeadName').text(c.name);
        $('#mbHeadStatus').text(presence(c));
        $('#mbArchiveBtn, #mbClearBtn').prop('disabled', !c.convId);
        $('#mbArchiveBtn').find('i').attr('class', c.archived ? 'fa-solid fa-box-open' : 'fa-solid fa-box-archive');
        $('#mbArchiveBtn').find('span').text(c.archived ? 'Unarchive chat' : 'Archive chat');
        var pinned = pinIndex(c) >= 0;
        $('#mbPinBtn').find('span').text(pinned ? 'Unpin chat' : 'Pin chat');
        $('#mbPinBtn').find('i').attr('class', 'fa-solid fa-thumbtack' + (pinned ? ' mb-unpin-ico' : ''));
    }

    function renderInfo() {
        var c = byId(state.activeId); if (!c) return;
        setImg($('#mbInfoAvatar'), c);
        $('#mbInfoName').text(c.name);
        $('#mbInfoRole').text(c.type === 'group' ? 'Group conversation' : '');
        $('#mbInfoPill').text(presence(c)).toggle(!!presence(c));

        var d = '';
        function row(icon, label, val) { return '<div class="mb-detail"><i class="fa-solid ' + icon + '"></i><div><small>' + label + '</small>' + esc(val) + '</div></div>'; }
        if (c.type === 'group') d += row('fa-users', 'Members', (c.members || []).join(', ') || 'Loading…');
        else d += row('fa-user', 'User name', c.name) + row('fa-phone', 'Mobile number', c.phone || 'Not available');
        var media = '', files = '';
        $.each(msgsOf(c.id), function (_, m) {
            if (!m.attachment || m.deleted) return;
            if (m.attachment.kind === 'image') {
                media += '<div class="mb-thumb-wrap"><img class="mb-thumb" src="' + esc(m.attachment.url) + '" alt="' + esc(m.attachment.name) + '">' +
                    downloadLink(m.attachment, 'mb-img-dl sm') + '</div>';
            }
            // every attachment (images too) is listed under Shared files, with download and forward
            files += '<div class="mb-file-row">' + fileCard(m.attachment) +
                (m.attachment.id != null ? '<button type="button" class="mb-icon-btn mb-info-fwd" data-aid="' + esc(m.attachment.id) +
                    '" data-name="' + esc(m.attachment.name) + '" title="Forward" aria-label="Forward ' + esc(m.attachment.name) + '"><i class="fa-solid fa-share"></i></button>' : '') +
                '</div>';
        });
        media = media || '<div class="mb-none" style="grid-column:1/-1">No shared media</div>';
        files = files || '<div class="mb-none">No shared files</div>';
        // only rewrite when something changed, so thumbnails do not reload on every poll
        var key = d + '\u0002' + media + '\u0002' + files;
        if (key === state.lastInfoHtml) return;
        state.lastInfoHtml = key;
        $('#mbInfoDetails').html(d);
        $('#mbInfoMedia').html(media);
        $('#mbInfoFiles').html(files);
    }

    // ------------------------------------------------------------------
    // Actions
    // ------------------------------------------------------------------
    function openChat(id) {
        var c = byId(id); if (!c) return;
        console.log("c", c);
        stopPolling();
        state.activeId = id;
        state.lastMsgHtml = null; state.lastInfoHtml = null; state.animIds = [];
        if (state.find.open) closeFind(true);          // search belongs to one conversation
        state.pendingFile = null; renderPending();
        setReply(null);
        $('#mbChat').removeClass('empty');
        $app.addClass('chat-open');
        $('#mbEmoji').removeClass('show');
        $input.val('').trigger('input');
        renderList(); renderHeader(); renderInfo();

        if (!c.convId) {   // no conversation yet; it is created on the first send
            messages[id] = [];
            renderMessages();
        } else {
            $msgs.html('<div class="mb-empty" style="margin:auto"><i class="fa-solid fa-spinner fa-spin"></i>Loading messages…</div>');
            state.lastMsgHtml = null;
            apiGet(URLS.messages, { conversationID: c.convId, beforeMessageID: 0, pageSize: PAGE_SIZE })
                .done(function (rows) {
                    if (state.activeId !== id) return;
                    messages[id] = [];
                    upsertMessages(id, rows);
                    c.hasOlder = rows.length >= PAGE_SIZE;
                    renderMessages(); renderList(); renderInfo();
                    markRead(c);
                    startPolling();
                    if (state.pendingGoto) { var g = state.pendingGoto; state.pendingGoto = null; gotoMessage(g); }   // opened from Favourites
                })
                .fail(function (msg) { if (state.activeId === id) $msgs.html('<div class="mb-empty" style="margin:auto">' + esc(msg) + '</div>'); });
            if (c.type === 'group') loadMembers(c);
        }
        if (window.matchMedia('(min-width: 768px)').matches) $input.trigger('focus');
    }

    function loadMembers(c) {
        apiGet(URLS.participants, { conversationID: c.convId }).done(function (rows) {
            c.members = $.map(rows, function (r) { return +r.UserID === ME_ID ? 'You' : (r.UserName || ('User ' + r.UserID)); });
            if (state.activeId === c.id) { renderHeader(); renderInfo(); }
        });
    }

    function markRead(c) {
        if (!c.convId) return;
        c.unread = 0;
        renderList();
        apiPost(URLS.markRead, { conversationID: c.convId }).done(refreshNavBadge);
    }

    function loadOlder(done) {
        var c = byId(state.activeId);
        if (!c || !c.convId || !c.hasOlder || state.loadingOlder) { if (done && !state.loadingOlder) done(); return; }
        var before = oldestServerId(c.id); if (!before) { if (done) done(); return; }
        state.loadingOlder = true;
        apiGet(URLS.messages, { conversationID: c.convId, beforeMessageID: before, pageSize: PAGE_SIZE })
            .done(function (rows) {
                if (state.activeId !== c.id) return;
                c.hasOlder = rows.length >= PAGE_SIZE;
                if (rows.length) { upsertMessages(c.id, rows); renderMessages('older'); }
            })
            .always(function () {
                state.loadingOlder = false;
                if (done && state.activeId === c.id) done();
            });
    }

    // Active chat polling: new messages from others and tick updates for my messages
    function startPolling() {
        stopPolling();
        state.pollTimer = setInterval(pollActive, POLL_MS);
    }
    function stopPolling() { clearInterval(state.pollTimer); state.pollTimer = null; }
    function pollActive() {
        var c = byId(state.activeId);
        if (!c || !c.convId || state.polling || document.hidden) return;
        state.polling = true;
        apiGet(URLS.receive, { conversationID: c.convId, afterMessageID: lastServerId(c.id) })
            .done(function (rows) {
                if (state.activeId !== c.id || !rows.length) return;
                var res = upsertMessages(c.id, rows);
                if (res.content) {                       // new or edited/deleted messages: rebuild
                    state.animIds = res.added;
                    renderMessages('keep'); renderList(); renderInfo();
                } else if (res.status.length) {          // only ticks changed: patch them in place
                    patchStatus(res.status);
                }
                if (res.incoming) {
                    markRead(c);   // sender's next poll shows the double tick
                    ring();
                }
            })
            .always(function () { state.polling = false; });
    }

    function unreadTotal() {
        var n = 0;
        $.each(chats, function (_, c) { n += c.unread || 0; });
        return n;
    }

    // Chat list polling: unread counts and chats started by other users
    function startListPolling() {
        clearInterval(state.listTimer);
        state.listTimer = setInterval(function () {
            if (document.hidden) return;
            var before = unreadTotal();
            loadConversations().done(function () {
                renderList(); refreshNavBadge();
                if (unreadTotal() > before) ring();   // new message in a chat that is not open
            });
        }, LIST_POLL_MS);
    }

    // Returns a promise resolving to the conversation id, creating the direct chat if needed
    function ensureConversation(c) {
        if (c.convId) return $.Deferred().resolve(c.convId).promise();
        return apiPost(URLS.startDirect, { otherUserID: c.userId }).then(function (rows) {
            var cid = rows.length ? +rows[0].ConversationID : 0;
            if (!cid) return $.Deferred().reject('Could not start the conversation.').promise();
            c.convId = cid;
            if (state.activeId === c.id) { renderHeader(); startPolling(); }
            return cid;
        });
    }

    function send() {
        var c = byId(state.activeId);
        var text = $.trim($input.val()), file = state.pendingFile;
        if (!c || (!text && !file)) return;
        if (text.length > MAX_TEXT) { toast('Message can be at most ' + MAX_TEXT + ' characters.'); return; }

        // optimistic bubble with a temporary negative id until the server returns the MessageID
        var rp = state.replyTo;
        var temp = {
            id: -(++state.tempId), from: 'me', text: text, time: new Date(), status: 'sending', deleted: false,
            forwarded: false,
            reply: rp ? {
                id: rp.id, mine: rp.from === 'me', senderName: rp.from === 'me' ? '' : senderContact(rp).name,
                text: rp.text, fileName: rp.attachment ? rp.attachment.name : '', kind: rp.attachment ? rp.attachment.kind : ''
            } : null,
            attachment: file ? { name: file.name, size: file.size, kind: file.kind, url: file.url } : null
        };
        msgsOf(c.id).push(temp);
        state.animIds = [temp.id];
        state.pendingFile = null; renderPending();
        setReply(null);
        $input.val('').trigger('input');
        $('#mbEmoji').removeClass('show');
        renderMessages(); renderList();

        ensureConversation(c)
            .then(function (cid) {
                var fd = new FormData();
                fd.append('__RequestVerificationToken', token());
                fd.append('conversationID', cid);
                fd.append('messageText', text);
                if (rp) fd.append('replyToMessageID', rp.id);
                if (file) fd.append('file', file.file, file.name);
                return $.ajax({ url: URLS.send, type: 'POST', data: fd, processData: false, contentType: false, dataType: 'json' })
                    .then(parseRows, handleFail);
            })
            .done(function (rows) {
                var r = rows[0] || {};
                temp.id = +r.MessageID || temp.id;
                temp.time = r.SentOn || temp.time;
                temp.status = 'sent';
                if (temp.attachment && r.AttachmentID != null) {
                    // point the bubble at the stored file instead of the local preview
                    if (temp.attachment.url && temp.attachment.url.indexOf('blob:') === 0) URL.revokeObjectURL(temp.attachment.url);
                    temp.attachment.id = r.AttachmentID;
                    temp.attachment.url = attachmentUrl(r.AttachmentID);
                }
                if (state.activeId === c.id) { renderMessages('keep'); renderInfo(); }
                renderList();
            })
            .fail(function (msg) {
                var l = msgsOf(c.id), i = l.indexOf(temp);
                if (i >= 0) l.splice(i, 1);
                if (state.activeId === c.id) {
                    renderMessages('keep');
                    if (!$.trim($input.val())) $input.val(text).trigger('input');   // give the text back
                    if (rp && !state.replyTo) setReply(rp);
                }
                renderList();
                toast(msg || 'Message was not sent.');
            });
    }

    function deleteMessage(mid) {
        var c = byId(state.activeId); if (!c) return;
        var m = msgsOf(c.id).filter(function (x) { return x.id === mid; })[0];
        if (!m || mid <= 0) return;
        $msgs.find('.mb-msg[data-mid="' + mid + '"]').addClass('deleting');
        apiPost(URLS.deleteMsg, { messageID: mid })
            .done(function (rows) {
                if (rows.length && (rows[0].Deleted === true || +rows[0].Deleted === 1)) {
                    m.deleted = true; m.attachment = null; m.text = '';
                } else toast('This message could not be deleted.');
            })
            .fail(toast)
            .always(function () {
                if (state.activeId === c.id) { state.lastMsgHtml = null; renderMessages('keep'); renderInfo(); }   // force: the bubble was faded out
                renderList();
            });
    }

    function toggleArchive() {
        var c = byId(state.activeId); if (!c || !c.convId) return;
        var target = !c.archived;
        apiPost(URLS.archive, { conversationID: c.convId, isArchived: target })
            .done(function () { c.archived = target; renderHeader(); renderList(); })
            .fail(toast);
    }

    function clearChat() {
        var c = byId(state.activeId); if (!c || !c.convId) return;
        confirmDialog({
            title: 'Clear this chat?',
            message: 'All messages in this conversation will be cleared for you. The other person still sees them.',
            okText: 'Clear chat', danger: true, icon: 'fa-solid fa-broom'
        }).done(function () {
            apiPost(URLS.clear, { conversationID: c.convId })
                .done(function () { messages[c.id] = []; c.last = null; c.hasOlder = false; renderMessages(); renderList(); renderInfo(); })
                .fail(toast);
        });
    }

    // ------------------------------------------------------------------
    // Reply to a message
    // ------------------------------------------------------------------
    function findMsg(id) {
        var c = byId(state.activeId); if (!c) return null;
        return msgsOf(c.id).filter(function (x) { return x.id === id; })[0] || null;
    }

    function setReply(m) {
        state.replyTo = m || null;
        var $bar = $('#mbReply');
        if (!m) { $bar.removeClass('show'); return; }
        var s = snippet(m.text, m.attachment ? m.attachment.name : '', m.attachment ? m.attachment.kind : '');
        $bar.find('.mb-reply-name').text(m.from === 'me' ? 'You' : senderContact(m).name);
        $bar.find('.mb-reply-text').html((s.icon ? '<i class="' + s.icon + ' me-1"></i>' : '') + esc(s.text));
        $bar.addClass('show');
        $input.trigger('focus');
    }

    // Scrolls to the original of a quoted reply, loading older pages if it is not on screen yet
    function gotoMessage(id, tries) {
        var $t = $msgs.find('.mb-msg[data-mid="' + id + '"]');
        if ($t.length) {
            var el = $msgs[0];
            var top = $t[0].offsetTop - el.clientHeight / 2 + $t[0].offsetHeight / 2;
            el.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
            $t.removeClass('mb-flash');
            setTimeout(function () { $t.addClass('mb-flash'); }, 10);
            setTimeout(function () { $t.removeClass('mb-flash'); }, 1800);
            return;
        }
        var c = byId(state.activeId);
        tries = tries || 0;
        if (!c || !c.hasOlder || tries >= 20) { toast('The original message is no longer available.'); return; }
        loadOlder(function () { gotoMessage(id, tries + 1); });
    }

    // ------------------------------------------------------------------
    // Search inside the open conversation
    //   The server returns every matching MessageID (whole history, newest first). Matches are
    //   highlighted in the bubbles; Up/Enter goes to the next older match, Down/Shift+Enter to the
    //   next newer one. Older matches that are not loaded yet are paged in by gotoMessage().
    // ------------------------------------------------------------------
    function openFind() {
        var f = state.find;
        f.open = true;
        $('#mbFind').prop('hidden', false);
        $('#mbFindBtn').addClass('active');
        $('#mbFindInput').trigger('focus').trigger('select');
    }

    function closeFind(noRender) {
        var f = state.find, had = !!f.q && noRender !== true;
        clearTimeout(f.timer);
        f.open = false; f.q = ''; f.ids = []; f.idx = -1; f.req++;
        $('#mbFind').prop('hidden', true);
        $('#mbFindInput').val('');
        $('#mbFindBtn').removeClass('active');
        updateFindUi();
        if (had) renderMessages('keep');   // remove the highlights
    }

    function runFind() {
        var f = state.find, c = byId(state.activeId);
        var q = $.trim($('#mbFindInput').val() || '');
        f.q = q; f.ids = []; f.idx = -1;
        var req = ++f.req;
        if (!q || !c || !c.convId) { updateFindUi(); renderMessages('keep'); return; }
        $('#mbFindCount').text('Searching…');
        renderMessages('keep');                        // highlight what is already on screen right away
        apiGet(URLS.search, { conversationID: c.convId, search: q })
            .done(function (rows) {
                if (req !== f.req || state.activeId !== c.id) return;   // a newer search replaced this one
                f.ids = $.map(rows, function (r) { return +r.MessageID; });
                if (f.ids.length) goFind(0); else { updateFindUi(); renderMessages('keep'); }
            })
            .fail(function (msg) {
                if (req !== f.req || state.activeId !== c.id) return;
                // server search unavailable: search the messages already loaded so Up/Down still work
                f.ids = localFind(c, q);
                if (f.ids.length) goFind(0); else { updateFindUi(); renderMessages('keep'); }
                toast((msg ? msg + ' ' : '') + 'Showing matches from loaded messages only.');
            });
    }

    // MessageIDs of loaded messages whose text or file name contains q, newest first
    function localFind(c, q) {
        var needle = q.toLowerCase(), ids = [];
        $.each(msgsOf(c.id), function (_, m) {
            if (m.deleted || m.id <= 0) return;
            var hay = ((m.text || '') + '\u0001' + (m.attachment ? m.attachment.name : '')).toLowerCase();
            if (hay.indexOf(needle) >= 0) ids.push(m.id);
        });
        return ids.reverse();
    }

    // i is an index into f.ids (0 = newest match); idx + 1 is older, idx - 1 is newer
    function goFind(i) {
        var f = state.find;
        if (!f.ids.length) return;
        f.idx = (i + f.ids.length) % f.ids.length;     // wraps around at both ends
        updateFindUi();
        renderMessages('keep');                        // moves the "current match" marker
        gotoMessage(f.ids[f.idx]);
    }

    function updateFindUi() {
        var f = state.find, n = f.ids.length;
        $('#mbFindCount').text(!f.q ? '' : n ? (f.idx + 1) + ' of ' + n + (n >= 500 ? '+' : '') : 'No matches')
            .toggleClass('none', !!f.q && !n);
        $('#mbFindPrev, #mbFindNext').prop('disabled', n < 2);
    }

    // ------------------------------------------------------------------
    // Dark / light theme. The choice is saved in this browser (localStorage 'mbTheme');
    // Index.cshtml applies it before the page draws.
    // ------------------------------------------------------------------
    function currentTheme() { return document.documentElement.getAttribute('data-mb-theme') === 'dark' ? 'dark' : 'light'; }

    function applyTheme(t, save) {
        document.documentElement.setAttribute('data-mb-theme', t);
        if (save) { try { localStorage.setItem('mbTheme', t); } catch (e) { } }
        var dark = t === 'dark';
        var next = dark ? 'Light theme' : 'Dark theme';
        $('#mbThemeBtn').attr({ title: next, 'aria-label': 'Switch to ' + next.toLowerCase(), 'aria-pressed': dark ? 'true' : 'false' })
            .find('i').attr('class', dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon');
        $('#mbThemeMenu').find('i').attr('class', dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon');
        $('#mbThemeMenu').find('span').text(next);
    }

    function toggleTheme() { applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true); }

    // ------------------------------------------------------------------
    // Favourite messages (private to the user)
    // ------------------------------------------------------------------
    function setFavorite(mid, value) {
        var c = byId(state.activeId);
        var m = mid > 0 ? findMsg(mid) : null;
        favPending[mid] = value;
        if (m) { m.favorite = value; renderMessages('keep'); }          // show the star right away
        return apiPost(URLS.setFavorite, { messageID: mid, isFavorite: value })
            .done(function () {
                toast(value ? 'Added to favourites' : 'Removed from favourites');
                // keep the Favourites tab in step: update it now if it is showing, otherwise reload when opened
                if (state.sideFavs && !value) state.sideFavs = state.sideFavs.filter(function (r) { return +r.MessageID !== mid; });
                if (state.tab === 'favorites') { renderList(); if (value) loadFavoritesTab(); }
                else if (value) state.sideFavs = null;
            })
            .fail(function (msg) {
                if (m) { m.favorite = !value; if (c && state.activeId === c.id) renderMessages('keep'); }
                toast(msg || 'Could not update favourites.');
            })
            .always(function () { delete favPending[mid]; });
    }

    var favModal = null;
    function openFavorites() {
        var c = byId(state.activeId);
        // "This chat" needs an existing conversation; otherwise start on "All chats"
        state.favScope = c && c.convId ? 'chat' : 'all';
        $('#mbFavModal .mb-tab[data-scope="chat"]').prop('disabled', !(c && c.convId));
        if (!favModal && window.bootstrap) favModal = window.bootstrap.Modal.getOrCreateInstance(document.getElementById('mbFavModal'));
        if (favModal) favModal.show();
        loadFavorites();
    }

    function loadFavorites() {
        var c = byId(state.activeId), scope = state.favScope;
        $('#mbFavModal .mb-tab').removeClass('active').filter('[data-scope="' + scope + '"]').addClass('active');
        var $list = $('#mbFavList').html('<div class="mb-empty"><i class="fa-solid fa-spinner fa-spin"></i>Loading…</div>');
        var req = (state.favReq = (state.favReq || 0) + 1);
        apiGet(URLS.favorites, { conversationID: scope === 'chat' && c ? c.convId : 0 })
            .done(function (rows) {
                if (req !== state.favReq) return;
                state.favRows = rows;
                $list.html(rows.length ? rows.map(function (r) { return favItemHtml(r); }).join('')
                    : '<div class="mb-empty"><i class="fa-regular fa-star"></i>No favourite messages yet.<br><small>Tap the ☆ next to a message to add it.</small></div>');
            })
            .fail(function (msg) { if (req === state.favReq) $list.html('<div class="mb-empty">' + esc(msg) + '</div>'); });
    }

    function favItemHtml(r, showChat) {
        var mine = +r.SenderUserID === ME_ID;
        var isImg = /^image\//i.test(r.ContentType || '') || r.MessageType === 'IMAGE';
        var s = snippet(r.MessageText || '', r.FileName || '', r.AttachmentID != null ? (isImg ? 'image' : 'file') : '');
        if (showChat === undefined) showChat = state.favScope === 'all';
        var where = showChat ? '<span class="mb-fav-chat">' + esc(r.ChatTitle || 'Chat') + '</span> · ' : '';
        return '<div class="mb-fav-item" data-mid="' + esc(r.MessageID) + '" data-cid="' + esc(r.ConversationID) + '" data-uid="' + esc(r.OtherUserID == null ? '' : r.OtherUserID) + '">' +
            '<button type="button" class="mb-fav-open" title="Go to message">' +
            '<div class="mb-fav-head">' + where + '<span class="mb-fav-from">' + esc(mine ? 'You' : (r.SenderName || 'User')) + '</span>' +
            '<span class="mb-fav-time">' + esc(listTime(r.SentOn)) + '</span></div>' +
            '<div class="mb-fav-text">' + (s.icon ? '<i class="' + s.icon + ' me-1"></i>' : '') + esc(s.text) + '</div>' +
            '</button>' +
            '<button type="button" class="mb-icon-btn mb-fav-remove" title="Remove from favourites" aria-label="Remove from favourites"><i class="fa-solid fa-star"></i></button>' +
            '</div>';
    }

    // Opens the chat a favourite belongs to and scrolls to the message
    function openFavorite(mid, cid, otherUid) {
        if (favModal) favModal.hide();
        var c = byConv(cid) || (otherUid ? byId('u' + otherUid) : null);
        if (!c) { toast('This chat is not available.'); return; }
        if (c.convId == null) c.convId = cid;
        // an archived chat is only listed under Archived; switch there (but stay on the Favourites tab)
        if (c.archived && state.tab !== 'archived' && state.tab !== 'favorites') {
            state.tab = 'archived';
            $('.mb-tab[data-tab]').removeClass('active').filter('[data-tab="archived"]').addClass('active');
        }
        if (state.activeId === c.id && msgsOf(c.id).length) { gotoMessage(mid); return; }
        state.pendingGoto = mid;
        openChat(c.id);
    }

    // ------------------------------------------------------------------
    // Forward an attachment to one or more users
    // ------------------------------------------------------------------
    var fwdModal = null;
    function openForward(att) {
        if (!att || att.id == null) return;
        state.forwardAtt = att;
        $('#mbFwdFile').text(att.name);
        $('#mbFwdSearch').val('');
        renderForwardList();
        updateForwardBtn();
        if (!fwdModal && window.bootstrap) fwdModal = window.bootstrap.Modal.getOrCreateInstance(document.getElementById('mbFwdModal'));
        if (fwdModal) fwdModal.show();
    }

    function renderForwardList() {
        var q = $.trim($('#mbFwdSearch').val() || '').toLowerCase();
        var checked = {};
        $('#mbFwdList input:checked').each(function () { checked[this.value] = true; });
        var users = chats.filter(function (c) {
            return c.type === 'direct' && c.userId && (!q || c.name.toLowerCase().indexOf(q) >= 0 || (c.phone || '').indexOf(q) >= 0);
        }).sort(function (a, b) { return a.name.localeCompare(b.name); });
        $('#mbFwdList').html(users.length ? users.map(function (c) {
            var id = 'mbFwdU' + c.userId;
            return '<label class="mb-fwd-item" for="' + id + '">' +
                '<input type="checkbox" class="form-check-input" id="' + id + '" value="' + c.userId + '"' + (checked[c.userId] ? ' checked' : '') + '>' +
                '<span class="mb-avatar sm">' + imgTag(c) + '</span>' +
                '<span class="mb-fwd-name">' + esc(c.name) + (c.phone ? '<small>' + esc(c.phone) + '</small>' : '') + '</span></label>';
        }).join('') : '<div class="mb-empty">No users found</div>');
    }

    function selectedForwardIds() {
        return $('#mbFwdList input:checked').map(function () { return this.value; }).get();
    }

    function updateForwardBtn() {
        var n = selectedForwardIds().length;
        $('#mbFwdCount').text(n ? n + ' selected' : 'Select users');
        $('#mbFwdSend').prop('disabled', !n);
    }

    function sendForward() {
        var att = state.forwardAtt, ids = selectedForwardIds();
        if (!att || !ids.length) return;
        var $btn = $('#mbFwdSend').prop('disabled', true).html('<i class="fa-solid fa-spinner fa-spin me-1"></i>Forwarding');
        apiPost(URLS.forward, { attachmentID: att.id, toUserIDs: ids.join(',') })
            .done(function (rows) {
                $.each(rows, function (_, r) {   // remember chats the procedure just created
                    var c = byId('u' + (+r.UserID));
                    if (c && r.ConversationID != null) c.convId = +r.ConversationID;
                });
                if (fwdModal) fwdModal.hide();
                toast('Forwarded to ' + rows.length + (rows.length === 1 ? ' user' : ' users'));
                var active = byId(state.activeId);
                if (active && ids.indexOf(String(active.userId)) >= 0) { renderHeader(); startPolling(); pollActive(); }
                loadConversations().done(renderList);
            })
            .fail(function (msg) { toast(msg || 'Could not forward the attachment.'); })
            .always(function () { $btn.html('<i class="fa-solid fa-share me-1"></i>Forward'); updateForwardBtn(); });
    }

    function renderPending() {
        var f = state.pendingFile, $p = $('#mbPending');
        $p.toggleClass('show', !!f);
        if (f) $p.find('span').text(f.name + ' (' + f.size + ')');
        updateSendState();
    }

    function updateSendState() {
        var len = $input.val().length;
        $send.prop('disabled', (!$.trim($input.val()) && !state.pendingFile) || len > MAX_TEXT);
        updateCounter(len);
    }

    // "12 / 250 · 238 left" under the message box; amber near the limit, red at the limit
    function updateCounter(len) {
        var left = MAX_TEXT - len;
        $('#mbCount').text(len + ' / ' + MAX_TEXT + ' \u00B7 ' + Math.max(left, 0) + ' left')
            .toggleClass('warn', left <= 20 && left > 0)
            .toggleClass('full', left <= 0);
    }

    // ------------------------------------------------------------------
    // Confirmation dialog (replaces window.confirm). Returns a promise that resolves on OK.
    // ------------------------------------------------------------------
    var confirmModal = null, confirmDeferred = null;
    function confirmDialog(opts) {
        var d = $.Deferred();
        var el = document.getElementById('mbConfirmModal');
        if (!el || !window.bootstrap) {                          // fallback if Bootstrap is not loaded
            if (window.confirm(opts.message)) d.resolve(); else d.reject();
            return d.promise();
        }
        if (confirmDeferred) confirmDeferred.reject();
        confirmDeferred = d;
        $('#mbConfirmTitle').text(opts.title || 'Are you sure?');
        $('#mbConfirmText').text(opts.message || '');
        $('#mbConfirmIcon').attr('class', 'mb-confirm-ico ' + (opts.danger ? 'danger' : ''))
            .html('<i class="' + (opts.icon || 'fa-solid fa-circle-question') + '"></i>');
        $('#mbConfirmOk').text(opts.okText || 'OK')
            .attr('class', 'btn btn-sm ' + (opts.danger ? 'btn-danger' : 'btn-primary'));
        if (!confirmModal) confirmModal = window.bootstrap.Modal.getOrCreateInstance(el);
        confirmModal.show();
        return d.promise();
    }
    function autosize() { $input.css('height', 'auto'); $input.css('height', Math.min($input[0].scrollHeight, 120) + 'px'); }

    function insertAtCursor(txt) {
        var el = $input[0], s = el.selectionStart, e = el.selectionEnd, v = el.value;
        // maxlength does not apply to text added by script, so check the limit here
        if (v.length - (e - s) + txt.length > MAX_TEXT) { toast('Message can be at most ' + MAX_TEXT + ' characters.'); return; }
        el.value = v.slice(0, s) + txt + v.slice(e);
        el.selectionStart = el.selectionEnd = s + txt.length;
        $input.trigger('input').trigger('focus');
    }

    // ------------------------------------------------------------------
    // Init
    // ------------------------------------------------------------------
    $(function () {
        $app = $('#mbApp');
        if (!$app.length) return;
        $list = $('#mbList'); $msgs = $('#mbMessages'); $typing = $('#mbTyping'); $input = $('#mbInput'); $send = $('#mbSend');

        setImg($('#mbMeAvatar'), { name: window.MB_USER_NAME || 'Me', color: '#2563EB', type: 'direct', userId: ME_ID, hasImage: true });
        if (window.MB_USER_NAME) $('#mbMeName').text(window.MB_USER_NAME);
        $('#mbEmoji').html(emojis.map(function (e) { return '<button type="button">' + e + '</button>'; }).join(''));

        if (window.matchMedia('(max-width: 1199.98px)').matches) $('#mbInfo').addClass('closed');
        else $('#mbInfoBtn').addClass('active');

        $app.removeClass('chat-open');
        $('#mbChat').addClass('empty');
        loadAll();

        // list
        $list.on('click', '.mb-pin-btn', function (e) {            // pin / unpin from the chat list
            e.stopPropagation();
            togglePin(byId(String($(this).closest('.mb-contact').data('id'))));
        });
        $list.on('click', '.mb-contact', function () { openChat(String($(this).data('id'))); });
        $list.on('click', '#mbRetry', loadAll);
        $list.on('keydown', '.mb-contact', function (e) {
            if (e.target !== this) return;                         // e.g. Enter on the pin button
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $(this).trigger('click'); }
        });
        $('#mbSearch').on('input', function () { state.query = $.trim($(this).val()); renderList(); });
        $('.mb-tab[data-tab]').on('click', function () {          // sidebar tabs only (not the Favourites tabs)
            $('.mb-tab[data-tab]').removeClass('active'); $(this).addClass('active');
            state.tab = $(this).data('tab');
            $('#mbSearch').attr('placeholder', state.tab === 'favorites' ? 'Search favourites' : 'Search chats');
            renderList();
            if (state.tab === 'favorites' && state.sideFavs) loadFavoritesTab();   // refresh in the background
        });

        // composer
        $input.on('input', function () { autosize(); updateSendState(); });
        $input.on('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey && !e.originalEvent.isComposing) { e.preventDefault(); send(); }
        });
        $send.on('click', send);
        updateCounter(0);

        // confirmation dialog buttons
        $('#mbConfirmOk').on('click', function () {
            var d = confirmDeferred; confirmDeferred = null;
            if (confirmModal) confirmModal.hide();
            if (d) d.resolve();
        });
        $('#mbConfirmModal').on('hidden.bs.modal', function () {   // Cancel, X, Esc or backdrop
            if (confirmDeferred) { confirmDeferred.reject(); confirmDeferred = null; }
            if (window.matchMedia('(min-width: 768px)').matches) $input.trigger('focus');   // no keyboard pop-up on phones
        });
        $('#mbConfirmModal').on('shown.bs.modal', function () { $('#mbConfirmOk').trigger('focus'); });
        $('#mbEmojiBtn').on('click', function (e) { e.stopPropagation(); $('#mbEmoji').toggleClass('show'); });
        $('#mbEmoji').on('click', 'button', function () { insertAtCursor($(this).text()); });
        $(document).on('click', function (e) { if (!$(e.target).closest('#mbEmoji, #mbEmojiBtn').length) $('#mbEmoji').removeClass('show'); });

        $('#mbAttachBtn').on('click', function () { $('#mbFile').trigger('click'); });
        $('#mbFile').on('change', function () {
            var f = this.files && this.files[0];
            this.value = '';
            if (!f) return;
            if (f.size > MAX_FILE) { toast('File is too large. Maximum size is 10 MB.'); return; }
            var isImg = /^image\//.test(f.type);
            state.pendingFile = { file: f, name: f.name, size: fmtSize(f.size), kind: isImg ? 'image' : 'file', url: isImg ? URL.createObjectURL(f) : '' };
            renderPending(); $input.trigger('focus');
        });
        $('#mbPendingClear').on('click', function () { state.pendingFile = null; renderPending(); });

        // messages
        $msgs.on('scroll', function () { if (this.scrollTop < 40) loadOlder(); });
        // reply: button on each bubble, or double-click / double-tap the bubble
        $msgs.on('click', '.mb-msg-reply', function () {
            setReply(findMsg(+$(this).closest('.mb-msg').data('mid')));
        });
        $msgs.on('dblclick', '.mb-bubble', function (e) {
            if ($(e.target).closest('a, button, .mb-img, .mb-quote').length) return;
            var m = findMsg(+$(this).closest('.mb-msg').data('mid'));
            if (m && !m.deleted && m.id > 0) setReply(m);
        });
        $('#mbReplyClose').on('click', function () { setReply(null); $input.trigger('focus'); });
        $msgs.on('click keydown', '.mb-quote', function (e) {
            if (e.type === 'keydown' && e.key !== 'Enter') return;
            gotoMessage(+$(this).data('goto'));
        });

        // forward: from a bubble or from Contact info > Shared files
        $msgs.on('click', '.mb-msg-fwd', function () {
            var m = findMsg(+$(this).closest('.mb-msg').data('mid'));
            if (m && m.attachment) openForward(m.attachment);
        });
        $app.on('click', '.mb-info-fwd', function () {
            openForward({ id: $(this).attr('data-aid'), name: $(this).attr('data-name') });
        });
        // dark / light theme: button next to the chat search, and in the ⋮ menu
        applyTheme(currentTheme(), false);
        $('#mbThemeBtn, #mbThemeMenu').on('click', toggleTheme);

        // pin from the ⋮ menu in the chat header
        $('#mbPinBtn').on('click', function () { togglePin(byId(state.activeId)); });

        // favourites: star on a message, list in a dialog
        $msgs.on('click', '.mb-msg-star', function () {
            var m = findMsg(+$(this).closest('.mb-msg').data('mid'));
            if (m && m.id > 0 && !m.deleted) setFavorite(m.id, !m.favorite);
        });
        $('#mbFavBtn').on('click', openFavorites);
        $('#mbFavModal').on('click', '.mb-tab[data-scope]', function () {
            if (this.disabled) return;
            state.favScope = $(this).data('scope'); loadFavorites();
        });
        // the same favourite rows are used in the dialog (#mbFavList) and in the Favourites tab (#mbList)
        $('#mbFavList, #mbList').on('click', '.mb-fav-open', function () {
            var $it = $(this).closest('.mb-fav-item');
            openFavorite(+$it.data('mid'), +$it.data('cid'), $it.data('uid') ? +$it.data('uid') : null);
        });
        $list.on('click', '.mb-fav-remove', function () {             // Favourites tab
            var $it = $(this).closest('.mb-fav-item'), mid = +$it.data('mid');
            $it.addClass('removing');
            setFavorite(mid, false).fail(function () { $it.removeClass('removing'); });   // the tab re-renders on success
        });
        $('#mbFavList').on('click', '.mb-fav-remove', function () {
            var $it = $(this).closest('.mb-fav-item'), mid = +$it.data('mid');
            $it.addClass('removing');
            setFavorite(mid, false)
                .done(function () {
                    $it.slideUp(150, function () {
                        $it.remove();
                        if (!$('#mbFavList .mb-fav-item').length) loadFavorites();   // shows the empty message
                    });
                })
                .fail(function () { $it.removeClass('removing'); });
        });

        // links in messages open outside the chat; in the Android app hand them to the app if it can
        $msgs.on('click', 'a.mb-link', function (e) {
            if (window.Android && typeof window.Android.openUrl === 'function') {
                e.preventDefault();
                try { window.Android.openUrl(this.href); } catch (err) { window.open(this.href, '_blank', 'noopener'); }
            }
        });

        // search inside the conversation
        $('#mbFindBtn').on('click', function () { if (state.find.open) closeFind(); else openFind(); });
        $('#mbFindClose').on('click', closeFind);
        $('#mbFindInput').on('input', function () {
            clearTimeout(state.find.timer);
            state.find.timer = setTimeout(runFind, 350);   // wait until the user pauses typing
        });
        $('#mbFindInput').on('keydown', function (e) {
            var f = state.find;
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); return; }
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if ($.trim(this.value) !== f.q) { clearTimeout(f.timer); runFind(); return; }   // not searched yet
            if (f.ids.length) goFind(f.idx + (e.shiftKey ? -1 : 1));
        });
        $('#mbFindPrev').on('click', function () { goFind(state.find.idx + 1); });   // older
        $('#mbFindNext').on('click', function () { goFind(state.find.idx - 1); });   // newer

        $('#mbFwdSearch').on('input', renderForwardList);
        $('#mbFwdList').on('change', 'input', updateForwardBtn);
        $('#mbFwdSend').on('click', sendForward);

        $msgs.on('click', '.mb-msg-del', function () {
            var mid = +$(this).closest('.mb-msg').data('mid');
            confirmDialog({
                title: 'Delete message?',
                message: 'This message will be deleted for everyone in this chat. This cannot be undone.',
                okText: 'Delete', danger: true, icon: 'fa-regular fa-trash-can'
            }).done(function () { deleteMessage(mid); });
        });
        $app.on('click', '.mb-img, .mb-thumb', function () { $('#mbLightbox img').attr('src', this.src); $('#mbLightbox').addClass('show'); });
        $('#mbLightbox').on('click', function () { $(this).removeClass('show'); });

        // attachment downloads in the conversation and in Contact info > Shared media / Shared files
        $app.on('click', '[data-dl-url]', function (e) {
            e.preventDefault();
            e.stopPropagation();
            downloadAttachment($(this).attr('data-dl-url'), $(this).attr('data-dl-name') || 'file');
        });

        // a user photo that fails to load (no ImgData / bad data) switches to the initials avatar once
        $app[0].addEventListener('error', function (e) {
            var img = e.target;
            if (!img || img.tagName !== 'IMG') return;
            var fb = img.getAttribute('data-fallback');
            if (!fb || img.getAttribute('src') === fb) return;
            failedPhotos[img.getAttribute('src')] = true;
            img.setAttribute('src', fb);
        }, true);
        $(document).on('keydown', function (e) {
            if (e.key !== 'Escape') return;
            if (state.replyTo && document.activeElement === $input[0]) setReply(null);
            $('#mbLightbox').removeClass('show'); $('#mbEmoji').removeClass('show');
        });
        $(document).on('visibilitychange', function () { if (!document.hidden) pollActive(); });

        // header / panels
        $('#mbBack').on('click', function () {
            stopPolling(); closeFind(true); state.activeId = null; renderList();
            $app.removeClass('chat-open'); $('#mbInfo').addClass('closed'); $('#mbInfoBtn').removeClass('active');
        });
        function toggleInfo(force) {
            var open = typeof force === 'boolean' ? force : $('#mbInfo').hasClass('closed');
            $('#mbInfo').toggleClass('closed', !open);
            $('#mbInfoBtn').toggleClass('active', open);
        }
        $('#mbInfoBtn, #mbHeadInfo').on('click', function () { toggleInfo(); });
        $('#mbInfoClose').on('click', function () { toggleInfo(false); });
        $('#mbArchiveBtn').on('click', toggleArchive);
        $('#mbClearBtn').on('click', clearChat);
    });
})(jQuery);
