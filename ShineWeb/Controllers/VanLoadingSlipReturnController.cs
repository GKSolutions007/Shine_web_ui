using DocumentFormat.OpenXml.Wordprocessing;
using ShineWeb.BuisnessLayer;
using ShineWeb.Models;
using System;
using System.Data;
using System.Web.Mvc;

namespace ShineWeb.Controllers
{
    public class VanLoadingSlipReturnController : Controller
    {
        // GET: VanLoadingSlipReturn
        public ActionResult Index(string Name, string strFormID)
        {
            if (Session["LoginUserID"] == null)
            {
                return RedirectToAction("Index", "Login");
            }
            else
            {
                int UID = Convert.ToInt32(Session["LoginUserID"]);
                DataTable dtPermission = (System.Data.DataTable)Session["dtPermission"];
                bool Formhaveanypermission = dtPermission.Select("MenuId = 547", null).Length > 0;
                if (!Formhaveanypermission && UID != 1)
                {
                    return RedirectToAction("nopermission", "Home",
                        new { emanmrofnoissimerpon = "PY3KdCdTbyxWJrx+jSGjLKT8MkjyRV6YMh0wrVTI17FAZtbxxHDFV3jyoXP+rY5P" });
                }
                Name = clsEncryptDecrypt.Decrypt(Name);
                string EnbBranch = UID == 1 ? "0" : dtPermission.Select("MenuID = 221", null).Length > 0 ? "1" : "0";
                string decFormID = clsEncryptDecrypt.Decrypt(strFormID);
                ViewData["FormName"] = Name;
                ViewData["FormID"] = decFormID;
                SingleMasterModel dam = new SingleMasterModel();
                dam.FormName = Name;
                dam.EnableBranch = EnbBranch;
                return View(dam);
            }
        }
    }
}