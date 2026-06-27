; Nayak-indie 5-checkbox EULA page — reuse in new app installers via:
;   !include "includes\eula-five-checkbox.nsh"
;   Page custom PageEula PageLeaveEula
;
; Customize header text and checkbox labels below for each product.

Var DialogEula
Var Checkbox1
Var Checkbox2
Var Checkbox3
Var Checkbox4
Var Checkbox5

Function PageEula
  ${If} $PassiveMode = 1
    Abort
  ${EndIf}
  ${If} ${Silent}
    Abort
  ${EndIf}

  !insertmacro MUI_HEADER_TEXT "Nayak-indie EULA Agreement" "GORI GAAND KA TOFA KAALI GAAND KO"

  nsDialogs::Create 1018
  Pop $DialogEula
  ${If} $DialogEula == error
    Abort
  ${EndIf}

  ${IfThen} $(^RTL) = 1 ${|} nsDialogs::SetRTL $(^RTL) ${|}

  ${NSD_CreateLabel} 0 0 100% 24u "You must accept all 5 EULA clauses under Nayak-indie to proceed with installation of this supreme app:"
  Pop $0

  ${NSD_CreateCheckbox} 10u 25u 100% 12u "MAI MANTA HU KI NAYAK-INDIE KA SBSE BADA LUND HAIN"
  Pop $Checkbox1

  ${NSD_CreateCheckbox} 10u 37u 100% 12u "iss app ko download krte time meri fudi gili ho rhi hain"
  Pop $Checkbox2

  ${NSD_CreateCheckbox} 10u 49u 100% 12u "aye haye chut main paani aa gya gui dekh kr"
  Pop $Checkbox3

  ${NSD_CreateCheckbox} 10u 61u 100% 12u "modi bhagwaan hain"
  Pop $Checkbox4

  ${NSD_CreateCheckbox} 10u 73u 100% 12u "i intelectually feel empowered with the supreme phrase of JAI BONGOLL!"
  Pop $Checkbox5

  nsDialogs::Show
FunctionEnd

Function PageLeaveEula
  ${NSD_GetState} $Checkbox1 $1
  ${NSD_GetState} $Checkbox2 $2
  ${NSD_GetState} $Checkbox3 $3
  ${NSD_GetState} $Checkbox4 $4
  ${NSD_GetState} $Checkbox5 $5

  ${If} $1 == ${BST_UNCHECKED}
  ${OrIf} $2 == ${BST_UNCHECKED}
  ${OrIf} $3 == ${BST_UNCHECKED}
  ${OrIf} $4 == ${BST_UNCHECKED}
  ${OrIf} $5 == ${BST_UNCHECKED}
    MessageBox MB_ICONEXCLAMATION|MB_OK "Tera kata hua nunu raat ko chudail kaat ke le jayegi aur app vi download nhi hoga bsdk.. maan jaaa"
    Abort
  ${EndIf}
FunctionEnd
