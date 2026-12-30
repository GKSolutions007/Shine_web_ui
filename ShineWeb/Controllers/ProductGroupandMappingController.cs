using System;
using System.Collections.Generic;
using System.Linq;
using System.Web;
using System.Web.Mvc;
using System.Data;

namespace ShineWeb.Controllers
{
    public class ProductGroupandMappingController : Controller
    {
        // GET: ProductGroupandMapping
        public ActionResult Index(string Name, string strFormID, string TypeID, string TranID)
        {
            if (Session["LoginUserID"] == null)
            {
                return RedirectToAction("Index", "Login");
            }
            else
            {
                int UID = Convert.ToInt32(Session["LoginUserID"]);
                DataTable dtPermission = (System.Data.DataTable)Session["dtPermission"];
                bool Formhaveanypermission = dtPermission.Select("MenuId = 543", null).Length > 0;
                if (!Formhaveanypermission && UID != 1)
                {
                    return RedirectToAction("nopermission", "Home",
                        new { emanmrofnoissimerpon = "tb+f9O2Wm3tg5NtQhzujtANya9bd+M01W71UAM02/zoOpChCv+3XaD9iSVRRWnK6" });
                }
                return View();
            }
        }
    }
}