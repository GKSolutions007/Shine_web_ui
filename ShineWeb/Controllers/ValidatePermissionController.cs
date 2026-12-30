using Newtonsoft.Json;
using ShineWeb.BuisnessLayer;
using ShineWeb.Helpers;
using System;
using System.Data;
using System.Net.Http;
using System.Web.Mvc;
namespace ShineWeb.Controllers
{
    public class ValidatePermissionController : Controller
    {
        DataTable dtRes, dtParent, dtPermission, dtReportParent, dtReportPermission, dtAppconfig, dtFinancialReportParent,
            dtFinancialReportPermission, dtCompReg, dtThemes = new DataTable();
        // GET: ValidatePermission
        clsBusinessLayer bl = new clsBusinessLayer();
        public ActionResult Index(string ID)
        {
            // Forward the current request's auth cookies to the API so the validatepermissions
            // call is authenticated even if the API endpoint is protected by [CookieAuthorize].
            using (HttpClient _client = ApiClient.CreateClientWithCookies(Request))
            {
                try
                {
                    HttpResponseMessage result = _client.GetAsync("validatepermissions?UID=" + ID).Result;
                    if (result.IsSuccessStatusCode)
                    {
                        var jsonString = result.Content.ReadAsStringAsync();

                        string json = JsonConvert.DeserializeObject<string>(jsonString.Result);
                        DataSet dtResult = JsonConvert.DeserializeObject<DataSet>(json);
                        if (dtResult.Tables.Count > 0)
                        {
                            dtCompReg = dtResult.Tables[0];
                            dtAppconfig = dtResult.Tables[1];
                            dtRes = dtResult.Tables[2];
                            dtParent = dtResult.Tables[3];
                            dtPermission = dtResult.Tables[4];
                            dtReportParent = dtResult.Tables[5];
                            dtReportPermission = dtResult.Tables[6];
                            dtFinancialReportParent = dtResult.Tables[7];
                            dtFinancialReportPermission = dtResult.Tables[8];
                            dtThemes = dtResult.Tables[9];
                        }
                    }
                    //DataTable dtRes = bl.BL_ExecuteParamSP("uspManageUsers", 4, ID);            
                    Session["LoginUserID"] = dtRes.Rows[0][0].ToString();
                    Session["LoginUser"] = dtRes.Rows[0][1].ToString();
                    Session["RoleID"] = dtRes.Rows[0]["RoleID"].ToString();
                    Session["UserImgData"] = dtRes.Rows[0]["ImgData"].ToString();
                    Session["NavBarVisible"] = "UserPermission";
                    //DataTable dtParent = bl.BL_ExecuteParamSP("uspMenuPermission", 1, null);
                    //DataTable dtPermission = bl.BL_ExecuteParamSP("uspMenuPermission", 2, Convert.ToInt32(Session["RoleID"]), Convert.ToInt32(Session["LoginUserID"]));//Convert.ToInt32(Session["LoginUserID"])

                    //DataTable dtReportParent = bl.BL_ExecuteParamSP("uspReportPermission", 1, Convert.ToInt32(Session["RoleID"]));
                    //DataTable dtReportPermission = bl.BL_ExecuteParamSP("uspReportPermission", 2, Convert.ToInt32(Session["RoleID"]), Convert.ToInt32(Session["LoginUserID"]));//Convert.ToInt32(Session["LoginUserID"])
                    //DataTable dtAppconfig = bl.BL_ExecuteParamSP("uspManageApplicationConfig", 1);
                    //DataTable dtCompReg = bl.BL_ExecuteSqlQuery("select * from tblCompanyRegistration");
                    Session["ConfirmFocus"] = dtAppconfig.Rows[0]["Confirmpopup"].ToString();
                    Session["ClearConfirmFocus"] = dtAppconfig.Rows[0]["ClearConfirmpopup"].ToString();
                    Session["CloseConfirmFocus"] = dtAppconfig.Rows[0]["CloseConfirmpopup"].ToString();
                    Session["AllowPrint"] = dtAppconfig.Rows[0]["AllowPrint"].ToString();
                    Session["ThemeID"] = dtAppconfig.Rows[0]["ThemeID"].ToString();
                    Session["UPIID"] = dtAppconfig.Rows[0]["UPIID"].ToString();
                    Session["Showallstatus"] = dtAppconfig.Rows[0]["Showallstatus"].ToString();
                    Session["DecimalValues"] = dtAppconfig.Rows[0]["DecimalValues"].ToString();
                    Session["ItemOrderby"] = dtAppconfig.Rows[0]["ItemOrderby"].ToString();
                    Session["ALSearchstartwith"] = dtAppconfig.Rows[0]["ALSearchstartwith"].ToString();                    
                    Session["GridItemOrderby"] = dtAppconfig.Rows[0]["GridItemOrderby"].ToString();
                    Session["GridALSearchstartwith"] = dtAppconfig.Rows[0]["GridALSearchstartwith"].ToString();

                    Session["RoundoffType"] = dtAppconfig.Rows[0]["Roundoff"].ToString();// 1 - nearest,2-lowest,3-heighest
                    Session["RoundoffValue"] = dtAppconfig.Rows[0]["RoundoffValue"].ToString();
                    Session["EnableReturnPrice"] = dtAppconfig.Rows[0]["EnableReturnPrice"].ToString();
                    Session["VisaPern"] = dtAppconfig.Rows[0]["VisaPern"].ToString();
                    Session["DefaultCustID"] = dtAppconfig.Rows[0]["DefaultCustID"].ToString();
                    Session["SelectinvoiceinSR"] = dtAppconfig.Rows[0]["SelectinvoiceinSR"].ToString();
                    Session["InvoiceStockOnlyProduct"] = dtAppconfig.Rows[0]["InvoiceStockOnlyProduct"].ToString();
                    Session["AssignInvBeatSalesmanfrom"] = dtAppconfig.Rows[0]["AssignInvBeatSalesmanfrom"].ToString();

                    Session["FilterDateType"] = dtAppconfig.Rows[0]["FilterDate"].ToString();
                    Session["PurchaseOneView"] = dtAppconfig.Rows[0]["PurchaseOneView"].ToString();
                    Session["SalesOneView"] = dtAppconfig.Rows[0]["SalesOneView"].ToString();
                    Session["AllSalesmanInvoice"] = dtAppconfig.Rows[0]["AllSalesmanInvoice"].ToString();
                    Session["SelectinvoiceinSR"] = dtAppconfig.Rows[0]["SelectinvoiceinSR"].ToString();
                    Session["FilterDateType"] = dtAppconfig.Rows[0]["FilterDate"].ToString();
                    Session["PurchaseOneView"] = dtAppconfig.Rows[0]["PurchaseOneView"].ToString();
                    Session["POSPricetype"] = dtAppconfig.Rows[0]["POSPricetype"].ToString();
                    Session["SalesOneView"] = dtAppconfig.Rows[0]["SalesOneView"].ToString();
                    Session["ItemsperPage"] = dtAppconfig.Rows[0]["ItemsperPage"].ToString();
                    Session["Invoiceallowduplicateitem"] = dtAppconfig.Rows[0]["Invoiceallowduplicateitem"].ToString();
                    Session["WriteoffAmt"] = dtAppconfig.Rows[0]["WriteoffAmt"].ToString();
                    Session["RetainDate"] = dtAppconfig.Rows[0]["RetainDate"].ToString();
                    Session["BeatMandatoryinCustomer"] = dtAppconfig.Rows[0]["BeatMandatoryinCustomer"].ToString();
                    Session["DraftAutoSaveTimeInterval"] = dtAppconfig.Rows[0]["DraftAutoSaveTimeInterval"].ToString();
                    Session["HomePeriod"] = dtAppconfig.Rows[0]["HomePeriod"].ToString();
                    Session["AutoRefresh"] = dtAppconfig.Rows[0]["AutoRefresh"].ToString();
                    Session["CTPPerPointAmount"] = dtAppconfig.Rows[0]["CTPPerPointAmount"].ToString();
                    Session["UpdateVendorinProduct"] = dtAppconfig.Rows[0]["UpdateVendorinProduct"].ToString();
                    Session["SpotSalesPriceMode"] = dtAppconfig.Rows[0]["SpotSalesPriceMode"].ToString();
                    Session["AllowPostChequeDaysColl"] = dtAppconfig.Rows[0]["AllowPostChequeDaysColl"].ToString();

                    Session["PurchaseAddnlDiscbeforeProdDisc"] = dtAppconfig.Rows[0]["PurchaseAddnlDiscbeforeProdDisc"].ToString();
                    Session["PurchaseTradeDiscbeforeProdDisc"] = dtAppconfig.Rows[0]["PurchaseTradeDiscbeforeProdDisc"].ToString();
                    Session["SalesAddnlDiscbeforeProdDisc"] = dtAppconfig.Rows[0]["SalesAddnlDiscbeforeProdDisc"].ToString();
                    Session["SalesTradeDiscbeforeProdDisc"] = dtAppconfig.Rows[0]["SalesTradeDiscbeforeProdDisc"].ToString();

                    Session["TCSPercentage"] = dtAppconfig.Rows[0]["TCSPercentage"].ToString();
                    Session["TCSApply"] = dtAppconfig.Rows[0]["TCSApply"].ToString();
                    Session["Bouncecharges"] = dtAppconfig.Rows[0]["Bouncecharges"].ToString();
                    
                    Session["RBSInvoice"] = dtAppconfig.Rows[0]["RBSInvoice"].ToString();
                    Session["RBSSalesReturn"] = dtAppconfig.Rows[0]["RBSSalesReturn"].ToString();
                    Session["RBSCollection"] = dtAppconfig.Rows[0]["RBSCollection"].ToString();
                    Session["TaxEditable"] = dtAppconfig.Rows[0]["TaxEditable"].ToString();

                    Session["F_SD"] = Convert.ToDateTime(dtCompReg.Rows[0]["F_SD"].ToString()).ToString("yyyy-MM-dd");//,dtCompReg.Rows[0]["F_SD"].ToString();
                    Session["F_ED"] = Convert.ToDateTime(dtCompReg.Rows[0]["F_ED"].ToString()).ToString("yyyy-MM-dd");//dtCompReg.Rows[0]["F_ED"].ToString();
                    Session["CompanyCode"] = dtCompReg.Rows[0]["CompanyCode"].ToString();
                    string fsd = Convert.ToDateTime(dtCompReg.Rows[0]["F_SD"].ToString()).ToString("yyyy-MM-dd");
                    string strWebExpDate = dtCompReg.Rows[0]["ExpiryDate"].ToString();
                    DateTime WebExpDate = Convert.ToDateTime(clsEncryptDecrypt.Decrypt(strWebExpDate));
                    string leftdays = "";                   
                        int daysleft = (WebExpDate.Date - DateTime.Today).Days;
                        if(daysleft <= 3)
                        {
                            leftdays = "Expire in "+daysleft + " days";
                        }
                    
                        Session["WebExpDate"] = leftdays;
                    Session["StateID"] = dtCompReg.Rows[0]["StateID"].ToString();
                    Session["dtParent"] = dtParent;
                    Session["dtPermission"] = dtPermission;
                    Session["dtReportParent"] = dtReportParent;
                    Session["dtReportPermission"] = dtReportPermission;
                    Session["dtFinancialReportParent"] = dtFinancialReportParent;
                    Session["dtFinancialReportPermission"] = dtFinancialReportPermission;
                    Session["dtCompany"] = dtCompReg;
                    string ThemeJson = JsonConvert.SerializeObject(dtThemes);
                    Session["JsonTheme"] = "";// ThemeJson;
                    ViewData["JsonTheme"] = ThemeJson;
                    string HaveMessagepermission = "false";
                    if (dtPermission.Rows.Count > 0)
                    {
                        HaveMessagepermission = ID == "1" || dtPermission.Select("MenuId = 584", null).Length > 0 ? "true" : "false";
                    }
                    Session["Messagepermission"] = HaveMessagepermission;
                    //string dtJSONPermission = JsonConvert.SerializeObject(dtPermission);
                    //Session["Menus"] = dtJSONPermission;
                    return RedirectToAction("Index", "Home");
                }
                catch (Exception ex)
                {
                    return RedirectToAction("Index", "Error", new { Msg = ex.Message });
                }
            }
        }
    }
}