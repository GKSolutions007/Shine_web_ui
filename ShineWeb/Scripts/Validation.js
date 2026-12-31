function InputCaseConvert(Type, str) {
    if (Type == 1) {//TitleCase
        return str.replace(
          /\w\S*/g,
          text => text.charAt(0).toUpperCase() + text.substring(1).toLowerCase()
        );
    }
    else if (Type == 2) {// Uppercase
        return str.toUpperCase();
    }
    else if (Type == 3) {//LowerCase
        return str.toLowerCase();
    }
    else if (Type == 4) {//No Case
        return str
    }
}
function scroll(id) {
    window.scrollTo(id.offsetLeft, id.offsetTop);
}
function Trimvalues() {
    $("input,textarea").each(function () {
        $(this).val($.trim($(this).val()));
    });
}
function MandatoryValidation(value, errordiv) {
    $(errordiv).html('');
    if (value.val() == '') {
        $(errordiv).html('* Field Should not be Empty');
        showErrorSnackbar("Field Should not be Empty");
        scroll(value);
        return false;
    }
    return true;
}
function MobilenoValidation(value, errordiv, IsMandatory) {
    $(errordiv).html('');
    var strRegex = /^([[0-9]{10,12})+$/;
    if (IsMandatory && !strRegex.test(value.val())) {
        //alert('Mobile no in 10 digits');
        $(errordiv).html('* Mobile Number should contain 10 or 12 digits');
        showErrorSnackbar("Mobile Number should contain 10 or 12 digits");
        scroll(value);
        return false;
    }
    else if (!IsMandatory && !strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('* Mobile Number should contain 10 or 12 digits');
        showErrorSnackbar("Mobile Number should contain 10 or 12 digits");
        return false;
    }
    return true;
}
function PhonenoValidation(value, errordiv, IsMandatory) {
    $(errordiv).html('');
    var strRegex = /^([[0-9]{10,12})+$/;
    if (IsMandatory && !strRegex.test(value.val())) {
        //alert('Mobile no in 10 digits');
        $(errordiv).html('* Phone Number should contain 10 or 12 digits ');
        showErrorSnackbar('Phone Number should contain 10 or 12 digits ');
        scroll(value);
        return false;
    }
    else if (!IsMandatory && !strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('* Phone Number should contain 10 or 12 digits ')
        showErrorSnackbar('Phone Number should contain 10 or 12 digits ')
        return false;
    }
    return true;
}
function EmailValidation(value, errordiv, IsMandatory) {
    $(errordiv).html('');
    var strRegex = /^([a-zA-Z0-9_\.\-\+])+\@(([a-zA-Z0-9\-])+\.)+([a-zA-Z0-9]{2,4})+$/;
    if (IsMandatory && !strRegex.test(value.val())) {
        $(errordiv).html('* Invalid Email Format (Ex. example@email.com)');;
        showErrorSnackbar("Invalid Email Format (Ex. example@email.com)");
        scroll(value);  
        return false;
    }
    else if (IsMandatory && value.val().length == 0) {
        $(errordiv).html('* Email ID should not be empty')
        showErrorSnackbar("Email ID should not be empty");
        scroll(value);
        return false;
    }
    else if (!IsMandatory && !strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('* Invalid Email Format (Ex. example@email.com)')
        showErrorSnackbar(" Invalid Email Format (Ex. example@email.com)");
        scroll(value);  
        return false;
    }
    return true;
}
function AadharValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([[0-9]{12})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {// && value.val().length > 0
        $(errordiv).html('* Aadhar Number Should be 12 Digits');
        showErrorSnackbar('Aadhar Number Should be 12 Digits');
        scroll(value);
        return false;
    }
    return true;
}
function PANValidation(value, errordiv, IsMandatory) {
    var strRegex = /^([a-zA-Z]{5}\d{4}[a-zA-Z]{1})+$/;
    $(errordiv).html('');
    if (IsMandatory && !strRegex.test(value.val())) {
        $(errordiv).html('*PAN must 10 characters (alphabets-5 numeric-4 alphabet-1)');
        showErrorSnackbar("PAN must 10 characters (alphabets-5 numeric-4 alphabet-1)");
        scroll(value);
        return false;
    }
    else if (!IsMandatory && !strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('*PAN must 10 characters (alphabets-5 numeric-4 alphabet-1)');
        showErrorSnackbar("PAN must 10 characters (alphabets-5 numeric-4 alphabet-1)");
        scroll(value);
        return false;
    }
    return true;
}
function MICRValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([0-9]{9})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('* MICR Should be 9 Digits');
        showErrorSnackbar("MICR Should be 9 Digits");
        scroll(value);
        return false;
    }
    return true;
}
function IFSCValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([a-zA-Z]{4}0[0-9A-Za-z]{6})+$/; // OLD
    //var strRegex = "^(?=.*[a-zA-Z]{4})([a-z0-9]{7,})+$";
    //(?=[^0-9]*[0-9])(?=[^A-Za-z]*[A-Za-z])
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('*Invalid IFSC format (alphabets-4, alphanumeric-7)');
        showErrorSnackbar("Invalid IFSC format (alphabets-4, alphanumeric-7)");
        scroll(value);
        return false;
    }
    return true;
}
function GSTINValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([0-9]{2}[a-zA-Z]{5}[0-9]{4}[a-zA-Z]{1}[0-9a-zA-Z]{3})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('GSTIN Number Must 15 characters (Numeric-2 Alpha-5 Numeric-4 Alpha-1 AlphaNumeric-3)');
        showErrorSnackbar("GSTIN Number Must 15 characters (Numeric-2 Alpha-5 Numeric-4 Alpha-1 AlphaNumeric-3)");
        scroll(value);
        return false;
    }
    return true;
}
function FSSAIValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([[0-9]{14})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('*Invalid FSSAI format (14 Numerics Only)');
        showErrorSnackbar("Invalid FSSAI format (14 Numerics Only)");
        scroll(value);
        return false;
    }
    return true;
}
function PINCodeValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([0-9]{6})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('*Invalid PIN Code format (6 Numerics Only)');
        showErrorSnackbar("Invalid PIN Code format (6 Numerics Only)");
        scroll(value);
        return false;
    }
    return true;
}
function ServiceTaxValidationn(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([a-zA-Z0-9]{15})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('*Invalid Service Tax format (15 alphanumeric)');
        showErrorSnackbar("Invalid Service Tax format (15 alphanumeric)");
        scroll(value);
        return false;
    }
    return true;
}
function HSNValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([0-9]{0,8})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('*Invalid HSN Code format (8 Numerics Only)');
        showErrorSnackbar("Invalid HSN Code format (8 Numerics Only)");
        scroll(value);
        return false;
    }
    return true;
}
function SACValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^([0-9]{0,8})+$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('*Invalid SAC Code format (8 Numerics Only)');
        showErrorSnackbar("Invalid SAC Code format (8 Numerics Only)");
        scroll(value);
        return false;
    }
    return true;
}
function WebsiteValidation(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^((https?|ftp|smtp):\/\/)?(www.)?[a-z0-9]+(\.[a-z]{2,}){1,3}(#?\/?[a-zA-Z0-9#]+)*\/?(\?[a-zA-Z0-9-_]+=[a-zA-Z0-9-%]+&?)?$/;
    if (!strRegex.test(value.val()) && value.val().length > 0) {
        $(errordiv).html('Invalid Website format');
        showErrorSnackbar("Invalid Website format");
        scroll(value);
        return false;
    }
    return true;
}
function AlphaNumericwithSplchar_old(Field, errordiv, event) {
    $(errordiv).html('');
    //var strRegex = /^[ A-Za-z0-9-_&*.,)(@@%]*$/
    var strRegex = /^[a-zA-Z0-9_@. ,%|*~&()\/-]+$/;
    if (!strRegex.test(Field.value)) {
        event.preventDefault();
        Field.value = Field.value.replace(strRegex, '');        
        $(errordiv).html('*Invalid special character');
        Field.style.borderColor = 'red';
        return false;
    } else {
        $(errordiv).html(''); 
        Field.style.borderColor = 'none';
    }
    return true;
}

// ✅ Block invalid characters BEFORE they appear (desktop + mobile)
function AlphaNumericMobileSafe(e, errordiv) {
    $(errordiv).html('');

    // Allow deletes, navigation, autofill
    if (!e.data) return true;

    var regex = /^[a-zA-Z0-9_@. ,%|*~&()\/-]$/;

    if (!regex.test(e.data)) {
        $(errordiv).html('*Invalid special character');
        
        return false; // ❌ blocks input (works on mobile)
    }

    return true;
}
function AlphaNumericBeforeInput(e, input, errordiv) {
    $(errordiv).html('');
    input.style.borderColor = ''; // reset

    // Allow delete, navigation, undo, redo
    if (!e.data) return true;

    // Allow paste & autofill
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') {
        return true;
    }

    var regex = /^[a-zA-Z0-9_@. ,%|*~&()\/-]$/;

    if (!regex.test(e.data)) {
        $(errordiv).html('*Invalid special character(_@. ,%|*~&()\/- only allowed)');
        if (errordiv) input.style.borderColor = 'red';
        return false; // ❌ block typing
    }

    return true;
}
// ✅ Fallback sanitizer (paste, autofill, IME)
function sanitizeAlphaNumeric(input, errordiv) {
    var sanitizeRegex = /[^a-zA-Z0-9_@. ,%|*~&()\/-]/g;
    var oldValue = input.value;
    $(errordiv).html('');
    input.value = input.value.replace(sanitizeRegex, '');
    input.style.borderColor = '';
    if (oldValue !== input.value) {
        if (errordiv) input.style.borderColor = 'red';
        $(errordiv).html('*Invalid special character(_@. ,%|*~&()\/- only allowed)');
    }
}
// Allow only letters and numbers (no spaces or special characters)
function AlphaNumericOnlyBeforeInput(e, input, errordiv) {
    $(errordiv).html('');
    input.style.borderColor = '';

    // Allow delete, backspace, undo, redo, etc.
    if (!e.data) return true;

    // Allow paste/drop (sanitized in input event)
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') {
        return true;
    }

    var regex = /^[a-zA-Z0-9]$/;

    if (!regex.test(e.data)) {
        if (errordiv) {
            $(errordiv).html('*Only alphabets and numbers are allowed.');
            input.style.borderColor = 'red';
        }
        return false;
    }

    return true;
}

// Sanitize pasted/autofill text
function sanitizeAlphaNumericOnly(input, errordiv) {
    var oldValue = input.value;

    // Remove everything except A-Z, a-z, 0-9
    input.value = input.value.replace(/[^a-zA-Z0-9]/g, '');

    $(errordiv).html('');
    input.style.borderColor = '';

    if (oldValue !== input.value) {
        if (errordiv) {
            $(errordiv).html('*Only alphabets and numbers are allowed.');
            input.style.borderColor = 'red';
        }
    }
}
////
function NumericWithHyphenSlashBeforeInput(e, input, errordiv) {
    $(errordiv).html('');
    input.style.borderColor = '';

    // Allow delete, navigation, undo, redo
    if (!e.data) return true;

    // Allow paste & autofill
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') {
        return true;
    }

    // Invalid chars
    var regex = /[^0-9\-\/]/;

    // If invalid character found
    if (regex.test(e.data)) {
        $(errordiv).html('*Only numbers, (-) and (/) are allowed');

        if (errordiv) {
            input.style.borderColor = 'red';
        }

        return false;
    }

    return true;
}

// Fallback sanitizer (paste, autofill, IME)
function sanitizeNumericWithHyphenSlash(input, errordiv) {

    var sanitizeRegex = /[^0-9\-\/]/g;
    var oldValue = input.value;

    $(errordiv).html('');

    input.value = input.value.replace(sanitizeRegex, '');

    input.style.borderColor = '';

    if (oldValue !== input.value) {

        if (errordiv) {
            input.style.borderColor = 'red';
        }

        $(errordiv).html('*Only numbers, (-) and (/) are allowed');
    }
}

////
function NumericPercentageBeforeInput(e, input, errordiv) {
    if (errordiv) $(errordiv).html('');
    input.style.borderColor = ''; // reset
    // Allow delete, navigation, undo, redo
    if (!e.data) return true;
    // Allow paste & autofill
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') {
        return true;
    }
    var regex = /^[0-9.]$/;
    if (!regex.test(e.data)) {
        if (errordiv) $(errordiv).html('* Numerics only allowed');
        if (errordiv) input.style.borderColor = 'red';
        return false; // ❌ block typing
    }
    else {
        if (e.data > 100 || e.data < 0) {
            if (errordiv) $(errordiv).html('* Invalid Percentage');
            if (errordiv) input.style.borderColor = 'red';
            return false; // ❌ block typing
        }
    }
    return true;
}

function sanitizeNumericPercentage(input, errordiv) {
    let value = input.value;
    if (errordiv) $(errordiv).html('');
    input.style.borderColor = '';

    // Allow only digits and one dot
    value = value.replace(/[^0-9.]/g, '');

    // Prevent more than one decimal point
    //if ((value.match(/\./g) || []).length > 1) {
    //    value = value.substring(0, value.length - 1);
    //}

    //input.value = value;

    // Empty is allowed while typing
    if (value === '') return;

    let num = parseFloat(value);

    if (isNaN(num)) {
        if (errordiv) $(errordiv).html('* Numbers only allowed');
        if (errordiv) input.style.borderColor = 'red';
        return;
    }

    if (num < 0 || num > 100) {
        if (errordiv) $(errordiv).html('* % must be 0 to 100');
        input.value = 0;
        if (errordiv) input.style.borderColor = 'red';
    }
}


function NumericOnlyBeforeInput(e, input, errordiv) {
    if (errordiv) $(errordiv).html('');
    input.style.borderColor = ''; // reset
    // Allow delete, navigation, undo, redo
    if (!e.data) return true;
    // Allow paste & autofill
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') {
        return true;
    }
    var regex = /^[0-9.]$/;
    if (!regex.test(e.data)) {
        if (errordiv) $(errordiv).html('* Numerics only allowed');
        if (errordiv) input.style.borderColor = 'red';
        return false; // ❌ block typing
    }
    else {
        if (e.data < 0) {
            if (errordiv) $(errordiv).html('* Invalid Value');
            if (errordiv) input.style.borderColor = 'red';
            return false; // ❌ block typing
        }
    }
    return true;
}
function sanitizeNumericOnly(input, errordiv) {
    let value = input.value;
    if (errordiv) $(errordiv).html('');
    input.style.borderColor = '';

    // Allow only digits and one dot
    value = value.replace(/[^0-9.]/g, '');

    // Prevent more than one decimal point
    //if ((value.match(/\./g) || []).length > 1) {
    //    value = value.substring(0, value.length - 1);
    //}

    //input.value = value;

    // Empty is allowed while typing
    if (value === '') return;

    let num = parseFloat(value);

    if (isNaN(num)) {
        if (errordiv) $(errordiv).html('* Numbers only allowed');
        if (errordiv) input.style.borderColor = 'red';
        return;
    }

    if (num < 0) {
        if (errordiv) $(errordiv).html('* Invalid Value');
        input.value = 0;
        if (errordiv) input.style.borderColor = 'red';
    }
}
function AlphaorNumericonly(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^[A-Za-z0-9]*$/
    if (!strRegex.test(value)) {
        $(errordiv).html('*Invalid special character');
        return false;
    }
    return true;
}
function Alphaonly(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^[A-Za-z]*$/
    if (strRegex.test(value)) {
        $(errordiv).html('*Invalid format(Must be Numeric only or Alphanumeric only)');
        showErrorSnackbar("Invalid format(Must be Numeric only or Alphanumeric only)");
        return false;
    }
    return true;
}
function AlphaAndNumericonly(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^(?=[^0-9]*[0-9])(?=[^A-Za-z]*[A-Za-z])\w+\Z*$/
    if (!strRegex.test(value)) {
        $(errordiv).html('*Invalid format(Must contain Alpha and Numeric)');
        showErrorSnackbar("Invalid format(Must contain Alpha and Numeric)");
        return false;
    }
    return true;
}
function Numericonly(value, errordiv) {
    $(errordiv).html('');
    var strRegex = /^[0-9]*$/
    if (!strRegex.test(value)) {
        $(errordiv).html('*Numbers only allowed');        
        return false;
    }
    return true;
}
function NumericwithDotonly(value, errordiv) {
    $(errordiv).html('');
    var Alphanumer = /^[0-9.]*$/
    if (!strRegex.test(value)) {
        $(errordiv).html('*Numbers only allowed');
        return false;
    }
    return true;
}
function allowAlphanumericOnly(selector) {
    // Input filtering
    document.querySelectorAll(selector).forEach(function (input) {
        input.addEventListener('input', function () {
            this.value = this.value.replace(/[^a-zA-Z0-9]/g, '');
        });

        // Optional: Prevent paste of invalid characters
        input.addEventListener('paste', function (e) {
            const pasted = (e.clipboardData || window.clipboardData).getData('text');
            if (/[^a-zA-Z0-9]/.test(pasted)) {
                e.preventDefault();
            }
        });
    });
}
function showSuccessSnackbar(message) {
    const toastBox = document.querySelector('.toastBox');
    let toastTimeout;
    let existingToast;
    // If a toast is already present, remove it before creating a new one
    if (existingToast) {
        clearTimeout(toastTimeout);
        existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.classList.add('toastSuccess');
    toast.innerHTML = `<button class="close-btn-sb">X</button><i class="fas fa-check-circle"></i> ${message}`;
    toastBox.appendChild(toast);
    existingToast = toast;

    const closeButton = toast.querySelector('.close-btn-sb');
    closeButton.addEventListener('click', () => {
        toast.remove();
        clearTimeout(toastTimeout);
        existingToast = null;
    });

    toastTimeout = setTimeout(() => {
        toast.remove();
        existingToast = null;
    }, 3000);
}
function showErrorSnackbar(message) {
    const toastBox = document.querySelector('.toastBox');
    let toastTimeout;
    let existingToast;
    // If a toast is already present, remove it before creating a new one
    if (existingToast) {
        clearTimeout(toastTimeout);
        existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.classList.add('toastError');
    toast.innerHTML = `<button class="close-btn-sb">X</button><i class="fas fa-remove"></i> ${message}`;
    toastBox.appendChild(toast);
    existingToast = toast;

    const closeButton = toast.querySelector('.close-btn-sb');
    closeButton.addEventListener('click', () => {
        toast.remove();
        clearTimeout(toastTimeout);
        existingToast = null;
    });

    toastTimeout = setTimeout(() => {
        toast.remove();
        existingToast = null;
    }, 3000);
}
function showInfoSnackbar(message) {
    const toastBox = document.querySelector('.toastBox');
    let toastTimeout;
    let existingToast;
    // If a toast is already present, remove it before creating a new one
    if (existingToast) {
        clearTimeout(toastTimeout);
        existingToast.remove();
    }
    const toast = document.createElement('div');
    toast.classList.add('toastInfo');
    toast.innerHTML = `<button class="close-btn-sb">X</button><i class="fa-solid fa-circle-info"></i> ${message}`;
    toastBox.appendChild(toast);
    existingToast = toast;

    const closeButton = toast.querySelector('.close-btn-sb');
    closeButton.addEventListener('click', () => {
        toast.remove();
        clearTimeout(toastTimeout);
        existingToast = null;
    });

    toastTimeout = setTimeout(() => {
        toast.remove();
        existingToast = null;
    }, 3000);
}
function setDate(FieldID, Type) {
    //console.log(" FieldID ", FieldID);
    var FilterDates = localStorage.getItem("FilterDatelist");
    var DateDatas = JSON.parse(FilterDates);
    var DateFilterData = DateDatas.filter(fd => fd.ID == (Type == 6 || Type == 7 ? 3 : Type == 2 ? 2 : Type == 4 ? 4 : 1));//Current Date
    if (DateFilterData) {
        $.each(DateFilterData, function (i, items) {
            //console.log(" FieldID ", FieldID, DateFilterData);
            $("#" + FieldID).attr("max", items.MaxDate.substring(0, 10));
            $("#" + FieldID).attr("min", items.MinDate.substring(0, 10));
            if (FieldID.includes("From")) {
                $("#" + FieldID).val(items.FromDate.substring(0, 10));
            } else {
                $("#" + FieldID).val(items.ToDate.substring(0, 10));
            }
        });
    }
    //$.ajax({
    //    //url: Url.Action("setdate", "Home"),
    //    url: "Home/setdate",
    //    type: 'get',
    //    contentType: 'json',
    //    data: { TypeID: Type },
    //    success: function (data) {
    //        $.each(data, function (i, items) {
    //            $("#" + FieldID).attr("max", items.MaxDate);
    //            $("#" + FieldID).attr("min", items.MinDate);
    //            $("#" + FieldID).val(items.Value);
    //        });
    //    }, error: function (data) {
    //        if (data.status == "401") {
    //            var msg = data.responseJSON.Message;
    //            //showErrorSnackbar(msg + " Logout and Login again.");
    //        }
    //    }
    //})
}
function setDateforCusRep(FieldID, Type,FromorTo) {
    var FilterDates = localStorage.getItem("FilterDatelist");
    var DateDatas = JSON.parse(FilterDates);
    var DateFilterData = DateDatas.filter(fd => fd.ID == (Type == 6 || Type == 7 ? 3 : Type == 2 ? 2 : Type == 4 ? 4 : 1));//Current Date
    if (DateFilterData) {
        $.each(DateFilterData, function (i, items) {
            $("#" + FieldID).attr("max", items.MaxDate.substring(0, 10));
            $("#" + FieldID).attr("min", items.MinDate.substring(0, 10));
            if (FromorTo == 1) {
                $("#" + FieldID).val(items.FromDate.substring(0, 10));
            } else {
                $("#" + FieldID).val(items.ToDate.substring(0, 10));
            }
        });
    }
    
}
function SetFilterDate() {
    var sel = $("#cmbFilterDatetype").val();// e.target.value;
    AssignDates("dtpFFrom", "dtpFTo", sel);
    return;
    //if (sel == 1)//CD
    //{
    //    setDate("dtpFFrom", 0);
    //    setDate("dtpFTo", 0);
    //}
    //else if (sel == 2)//PMFD
    //{
    //    setDate("dtpFFrom", 2);
    //    setDate("dtpFTo", 0);
    //}
    //else if (sel == 3)//PMFD
    //{
    //    setDate("dtpFFrom", 6);
    //    setDate("dtpFTo", 7);
    //}
    //else if (sel == 4)//FSC
    //{
    //    setDate("dtpFFrom", 1);
    //    setDate("dtpFTo", 0);
    //}
    //else if (sel == 5)//TQ
    //{
    //    setDate("dtpFFrom", 9);
    //    setDate("dtpFTo", 10);
    //}
    // else if (sel == 6)//PQ
    //{
    //    setDate("dtpFFrom", 11);
    //    setDate("dtpFTo", 12);
    //}
}
function AssignDates(FromFieldID, ToFieldID, Type) {
    var FilterDates = localStorage.getItem("FilterDatelist");
    var DateDatas = JSON.parse(FilterDates);
    var DateFilterData = DateDatas.filter(fd => fd.ID == Type);
    if (DateFilterData) {
        $.each(DateFilterData, function (i, items) {
            $("#" + FromFieldID).attr("max", items.MaxDate.substring(0,10));
            $("#" + FromFieldID).attr("min", items.MinDate.substring(0, 10));
            $("#" + FromFieldID).val(items.FromDate.substring(0, 10));
            $("#" + ToFieldID).attr("max", items.MaxDate.substring(0, 10));
            $("#" + ToFieldID).attr("min", items.MinDate.substring(0, 10));
            $("#" + ToFieldID).val(items.ToDate.substring(0, 10));
        });
    }
}
function getCurrentDate() {
    var today = new Date();
    var dd = today.getDate();
    var mm = today.getMonth() + 1; //January is 0!
    var yyyy = today.getFullYear();
    if (dd < 10) {
        dd = '0' + dd;
    }

    if (mm < 10) {
        mm = '0' + mm;
    }
    today = yyyy + '-' + mm + '-' + dd;
    return today;
}
document.addEventListener("keydown", function (event) {
    if (event.key === "F5") {        
        event.preventDefault();
        var IsEnable = $("#btnSave").is(":disabled");
        var IsVisible = $("#btnSave").is(":visible");        
        if (!IsEnable && IsVisible)
            $("#btnSave").click();
    }
    if (event.key === "F6") {
        event.preventDefault();
        var IsEnable = $("#btnClear").is(":disabled");
        var IsVisible = $("#btnClear").is(":visible");      
        if (!IsEnable && IsVisible)
            $("#btnClear").click();
    }
    if (event.altKey && event.key.toLowerCase() === "x") {
        event.preventDefault();
        var IsEnable = $("#btnClose").is(":disabled");
        var IsVisible = $("#btnClose").is(":visible");
        if (!IsEnable && IsVisible)
            $("#btnClose").click();
    }
    if (event.ctrlKey && event.key.toLowerCase() === 'i') {
        event.preventDefault();
        if (!checkAddEditPermission(223)) {
            showErrorSnackbar(
                `You don't have permission for &ensp;<h4><code>Invoice</code></h4>`
            );
            return;
        }    
        var permsLocName = ReturnMenuLocationName(223);
        var RedirectLocName = permsLocName || "Invoice";
        window.open(
            RedirectLocName + '?name=KUGYxS%2bKhoQB3%2fYrx1I0cQ%3d%3d&strFormID=jJOtHsRVwYECOhoiBc69dA%3d%3d&TypeID=jJOtHsRVwYECOhoiBc69dA%3d%3d&TranID=jJOtHsRVwYECOhoiBc69dA%3d%3d',
            '_blank'
        );
    }
    if (event.ctrlKey && event.key.toLowerCase() === 'r') {
        event.preventDefault();
        if (!checkAddEditPermission(247)) {
            showErrorSnackbar(
                `You don't have permission for &ensp;<h4><code>Collection</code></h4>`
            );
            return;
        }
        var permsLocName = ReturnMenuLocationName(247);
        var RedirectLocName = permsLocName || "CollectionPayment";
        window.open(
            RedirectLocName + '?name=V5BIclDO7YSWXMUYe9qSUbB92jlocOM14lUepH77xc4%3D&strFormID=NyU15GCpL%2FZR9n8fK57WAg%3D%3D&TypeID=jJOtHsRVwYECOhoiBc69dA%3D%3D&TranID=jJOtHsRVwYECOhoiBc69dA%3D%3D',
            '_blank'
        );
    }
    if (event.ctrlKey && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        if (!checkAddEditPermission(242)) {
            showErrorSnackbar(
                `You don't have permission for &ensp;<h4><code>Collection</code></h4>`
            );
            return;
        }
        var permsLocName = ReturnMenuLocationName(242);
        var RedirectLocName = permsLocName || "CollectionPayment";
        window.open(
            RedirectLocName + '?name=w3tjkQAA1vr%2BSnaRJEKUVw%3D%3D&strFormID=IXL1NOfIxouMMmMKvHxKbA%3D%3D&TypeID=jJOtHsRVwYECOhoiBc69dA%3D%3D&TranID=jJOtHsRVwYECOhoiBc69dA%3D%3D',
            '_blank'
        );
    }
    if (event.key === "F10") {
        event.preventDefault();
        
        //var rows = $("#tblProductData tbody tr");
        //var rowCount = rows.length;

        //if (rowCount === 1) {
        //    rows.first()
        //        .find("input:enabled, select:enabled, textarea:enabled")
        //        .first()
        //        .focus();
        //} else if (rowCount > 1) {
        //    rows.last()
        //        .find("input:enabled, select:enabled, textarea:enabled")
        //        .first()
        //        .focus();
        //}
        var rows = $(".g tbody tr"); 
        if (!rows.length) {
            rows = $("#tblProductData tbody tr");
        }

        if (rows.length) {
            var row = rows.length === 1 ? rows.first() : rows.last();
            // console.log("focus row data",
            //     row.find("input:enabled:visible, select:enabled, textarea:enabled"),
            //     row.find("input:enabled:visible, select:enabled, textarea:enabled").first());
            row.find("input:enabled:visible, select:enabled, textarea:enabled")
                .first()
                .trigger("focus");
        }
    }
});
function Gridautofocus() {
    //var rows = $("#tblProductData tbody tr");
    //var rowCount = rows.length;

    //if (rowCount === 1) {
    //    rows.first()
    //        .find("input:enabled, select:enabled, textarea:enabled")
    //        .first()
    //        .focus();
    //} else if (rowCount > 1) {
    //    rows.last()
    //        .find("input:enabled, select:enabled, textarea:enabled")
    //        .first()
    //        .focus();
    //}
    var rows = $(".g tbody tr");
    if (!rows.length) {
        rows = $("#tblProductData tbody tr");
    }

    if (rows.length) {
        var row = rows.length === 1 ? rows.first() : rows.last();

        row.find("input:enabled:visible, select:enabled, textarea:enabled")
            .first()
            .trigger("focus");
    }
}
function numberToIndianCurrencyWords(amount) {

    amount = parseFloat(amount);

    if (isNaN(amount))
        return "";

    if (amount === 0)
        return "";

    const ones = [
        "", "One", "Two", "Three", "Four", "Five", "Six",
        "Seven", "Eight", "Nine", "Ten", "Eleven",
        "Twelve", "Thirteen", "Fourteen", "Fifteen",
        "Sixteen", "Seventeen", "Eighteen", "Nineteen"
    ];

    const tens = [
        "", "", "Twenty", "Thirty", "Forty",
        "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
    ];

    function convertHundreds(num) {

        let str = "";

        if (num > 99) {
            str += ones[Math.floor(num / 100)] + " Hundred ";
            num %= 100;
        }

        if (num > 19) {
            str += tens[Math.floor(num / 10)] + " ";
            num %= 10;
        }

        if (num > 0) {
            str += ones[num] + " ";
        }

        return str.trim();
    }

    function convertNumber(num) {

        if (num === 0)
            return "Zero";

        let result = "";

        const crore = Math.floor(num / 10000000);
        num %= 10000000;

        const lakh = Math.floor(num / 100000);
        num %= 100000;

        const thousand = Math.floor(num / 1000);
        num %= 1000;

        const remainder = num;

        if (crore)
            result += convertHundreds(crore) + " Crore ";

        if (lakh)
            result += convertHundreds(lakh) + " Lakh ";

        if (thousand)
            result += convertHundreds(thousand) + " Thousand ";

        if (remainder)
            result += convertHundreds(remainder);

        return result.trim();
    }

    let rupees = Math.floor(amount);

    let paise = Math.round((amount - rupees) * 100);

    let words = convertNumber(rupees) + " Rupees";

    if (paise > 0) {
        words += " and " + convertNumber(paise) + " Paise";
    }

    words += " Only";

    return words;
}
