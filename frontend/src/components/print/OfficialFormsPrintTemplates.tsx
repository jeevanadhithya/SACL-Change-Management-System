import React from 'react';
import type { ChangeRequestRecord, FormIdentifier } from '../../types/pcms';
import { getActiveRiskRows } from '../../utils/workflow';

function Box({ checked }: { checked: boolean }) {
  return (
    <span className="inline-flex items-center justify-center w-3.5 h-3.5 border border-black bg-white text-[10px] font-bold leading-none mr-1 align-middle shrink-0">
      {checked ? '✓' : ''}
    </span>
  );
}

function OfficialDocFooter({
  line1,
  line2,
  rightText,
  indentClass = '',
}: {
  line1: string;
  line2?: string;
  rightText?: string;
  indentClass?: string;
}) {
  return (
    <div className="official-doc-footer">
      {line2 ? (
        <div className={`official-doc-code-stacked ${indentClass}`.trim()}>
          <span className="official-doc-code-line1">{line1}</span>
          <span className="official-doc-code-line2">{line2}</span>
        </div>
      ) : (
        <div className={`official-doc-code-single ${indentClass}`.trim()}>
          {line1}
        </div>
      )}
      {rightText ? <div className="official-doc-page-right">{rightText}</div> : null}
    </div>
  );
}

function OfficialHeader({
  title,
  rightBlock,
  shortBrand = false,
  leftWidth = '27%',
  rightWidth = '25%',
}: {
  title: React.ReactNode;
  rightBlock?: React.ReactNode;
  shortBrand?: boolean;
  leftWidth?: string;
  rightWidth?: string;
}) {
  return (
    <table className="official-paper-table table-fixed">
      <colgroup>
        <col style={{ width: leftWidth }} />
        <col />
        {rightBlock ? <col style={{ width: rightWidth }} /> : null}
      </colgroup>
      <tbody>
        <tr>
          <td className="align-middle bg-white py-2 px-2.5">
            <div className="flex items-center gap-2">
              <img
                src="/assets/aistudio/SakthiLogo_37b22494.png"
                alt="Sakthi Auto"
                className="h-9 w-auto object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
              {shortBrand ? (
                <div className="text-[11px] font-bold leading-tight uppercase tracking-wide">
                  SAKTHI
                  <br />
                  AUTO
                </div>
              ) : (
                <div className="text-[10px] font-bold leading-tight uppercase">
                  SAKTHI
                  <br />
                  AUTO COMPONENT
                  <br />
                  LIMITED
                </div>
              )}
            </div>
          </td>
          <td className="text-center align-middle bg-white py-2 px-3">
            <div className="text-[15px] font-bold tracking-wide uppercase leading-snug">
              {title}
            </div>
          </td>
          {rightBlock && (
            <td className="align-middle text-[10px] bg-white py-1.5 px-2.5">
              {rightBlock}
            </td>
          )}
        </tr>
      </tbody>
    </table>
  );
}

function OfficialGridFiller({ colWidths }: { colWidths: string[] }) {
  return (
    <div className="official-grid-filler-wrap" aria-hidden="true">
      <table className="official-paper-table official-filler-table table-fixed">
        <colgroup>
          {colWidths.map((w, idx) => (
            <col key={idx} style={{ width: w }} />
          ))}
        </colgroup>
        <tbody>
          <tr style={{ height: '100%' }}>
            {colWidths.map((_, idx) => (
              <td key={idx} className="bg-white" />
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function PrintForm1PCRF({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  const f = record.form1;
  const showFoundryOnly = !isBlankTemplate && f.facilityScope === 'Foundry';
  const showMachineShopOnly = !isBlankTemplate && f.facilityScope === 'Machine Shop';
  const showBoth = isBlankTemplate || (!showFoundryOnly && !showMachineShopOnly);

  const partRows = f.particularsRows || [];
  const rowCount = partRows.length;
  const totalChars =
    partRows.reduce(
      (sum, r) =>
        sum +
        (r.particulars?.length || 0) +
        (r.customParticular?.length || 0) +
        (r.currentStatus?.length || 0) +
        (r.changeRequired?.length || 0),
      0,
    ) +
    (f.reasonForChange?.length || 0) +
    (f.cftCommentsFoundry?.length || 0) +
    (f.cftCommentsMachineShop?.length || 0) +
    (f.customerCommunicationDetail?.length || 0);

  const isDense = rowCount >= 8 || totalChars >= 1500;
  const densityClass = isDense ? ' official-table-compact' : '';
  const rowMinHeightClass = isBlankTemplate
    ? 'min-h-[120px]'
    : rowCount <= 2 && totalChars < 700
      ? 'min-h-[115px]'
      : rowCount <= 4 && totalChars < 1000
        ? 'min-h-[60px]'
        : '';
  const boxMinHeightClass = isBlankTemplate
    ? 'min-h-[110px]'
    : rowCount <= 4 && totalChars < 750
      ? 'min-h-[95px]'
      : '';

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 1 Header: Logo left, Title vertically & horizontally centered */}
        <OfficialHeader title="PROCESS CHANGE REQUISITION FORM" leftWidth="26%" />

        {/* Requisition Metadata Table */}
        <table className={`official-paper-table${densityClass} table-fixed`}>
          <colgroup>
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '23%' }} />
            <col style={{ width: '17%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '17%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td className="font-bold align-middle whitespace-nowrap">REQUISITION BY :</td>
              <td className="align-middle break-words">{f.requisitionBy}</td>
              <td className="font-bold align-middle whitespace-nowrap">REQUISITIONER SIGN :</td>
              <td className="align-middle break-words">{f.requisitionerSign}</td>
              <td className="font-bold align-middle whitespace-nowrap">PCRF NO. :</td>
              <td className="font-bold align-middle break-words">{f.pcrfNo}</td>
            </tr>
            <tr>
              <td className="font-bold align-middle whitespace-nowrap">DEPARTMENT :</td>
              <td className="align-middle break-words">{f.department}</td>
              <td className="font-bold align-middle whitespace-nowrap">REQUISITIONER HOD SIGN :</td>
              <td className="align-middle break-words">{f.requisitionerHodSign}</td>
              <td className="font-bold align-middle whitespace-nowrap">DATE :</td>
              <td className="align-middle">{f.date}</td>
            </tr>
            <tr>
              <td className="font-bold align-middle whitespace-nowrap">CUSTOMER :</td>
              <td className="align-middle break-words">{f.customer}</td>
              <td className="font-bold align-middle whitespace-nowrap">PART NAME :</td>
              <td className="align-middle break-words">{f.partName}</td>
              <td className="font-bold align-middle whitespace-nowrap">PART NO. :</td>
              <td className="align-middle break-words">{f.partNo}</td>
            </tr>
            <tr>
              <td className="font-bold align-middle">CLASSIFICATION</td>
              <td colSpan={5} className="align-middle">
                <div className="grid grid-cols-4 gap-2 px-2">
                  {(['Man', 'Machine', 'Material', 'Method'] as const).map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center justify-center font-semibold uppercase"
                    >
                      <Box checked={!isBlankTemplate && Boolean(f.classifications?.includes(c))} /> {c}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
            <tr className="official-shade-bar">
              <td colSpan={6} className="text-center font-bold uppercase align-middle">
                DETAILS OF CHANGE REQUIRED
              </td>
            </tr>
          </tbody>
        </table>

        {/* Details of Change Required + Reason */}
        <table className={`official-paper-table${densityClass} table-fixed`}>
          <colgroup>
            <col style={{ width: '30%' }} />
            <col style={{ width: '35%' }} />
            <col style={{ width: '35%' }} />
          </colgroup>
          <thead>
            <tr className="official-shade-bar">
              <th className="text-center uppercase align-middle">PARTICULARS</th>
              <th className="text-center uppercase align-middle">CURRENT STATUS</th>
              <th className="text-center uppercase align-middle">CHANGE REQUIRED</th>
            </tr>
          </thead>
          <tbody>
            {partRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="text-center py-6 italic text-[#444444] bg-white align-middle">
                  No change details entered.
                </td>
              </tr>
            ) : (
              partRows.map((row, rowIdx) => (
                <tr key={row.id}>
                  <td className="align-top whitespace-pre-wrap break-words leading-snug py-1.5">
                    <div className={rowMinHeightClass}>
                      {row.particulars === 'Any Other' && row.customParticular
                        ? `Any Other: ${row.customParticular}`
                        : row.particulars}
                    </div>
                  </td>
                  <td className="align-top whitespace-pre-wrap break-words leading-snug py-1.5">
                    <div className={rowMinHeightClass}>{row.currentStatus}</div>
                  </td>
                  <td className="align-top whitespace-pre-wrap break-words leading-snug py-1.5">
                    <div className={`${rowMinHeightClass} flex justify-between gap-2`}>
                      <div className="whitespace-pre-wrap break-words flex-1">
                        {row.changeRequired}
                      </div>
                      {rowIdx === 0 && (
                        <div className="shrink-0 flex flex-col gap-1 text-[9px] font-bold pl-1.5 border-l border-black/15">
                          <span className="inline-flex items-center justify-between gap-1">
                            <span>F</span>
                            <Box
                              checked={
                                !isBlankTemplate &&
                                (row.targetFacility === 'F' || f.facilityScope === 'Foundry')
                              }
                            />
                          </span>
                          <span className="inline-flex items-center justify-between gap-1">
                            <span>M</span>
                            <Box
                              checked={
                                !isBlankTemplate &&
                                (row.targetFacility === 'M' || f.facilityScope === 'Machine Shop')
                              }
                            />
                          </span>
                          <span className="inline-flex items-center justify-between gap-1">
                            <span>F&amp;M</span>
                            <Box
                              checked={
                                !isBlankTemplate &&
                                (row.targetFacility === 'F&M' ||
                                  f.facilityScope === 'Foundry & Machine Shop')
                              }
                            />
                          </span>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
            <tr className="official-shade-bar">
              <td colSpan={3} className="text-center font-bold uppercase align-middle">
                REASON FOR CHANGE REQUIRED
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="align-top py-1.5">
                <div className={boxMinHeightClass}>
                  <div className="mb-1.5 flex flex-wrap items-center gap-6 text-[10px] font-semibold">
                    <span className="inline-flex items-center">
                      <Box checked={!isBlankTemplate && f.changeType === 'Product'} /> Product
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-flex items-center">
                        <Box checked={!isBlankTemplate && f.changeType === 'Process'} /> Process
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[9px] font-normal">
                        (
                        <span className="inline-flex items-center">
                          <Box checked={!isBlankTemplate && f.facilityScope !== 'Machine Shop'} /> F
                        </span>
                        <span>/</span>
                        <span className="inline-flex items-center">
                          <Box checked={!isBlankTemplate && f.facilityScope !== 'Foundry'} /> M
                        </span>
                        )
                      </span>
                    </span>
                    <span className="inline-flex items-center">
                      <Box checked={!isBlankTemplate && f.changeType === 'Design'} /> Design
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap break-words leading-snug">
                    {f.reasonForChange}
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* CFT Comments Section (Own Table for Exact Alignment) */}
        <table className={`official-paper-table${densityClass} table-fixed`}>
          {showBoth ? (
            <colgroup>
              <col style={{ width: '34%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '34%' }} />
              <col style={{ width: '16%' }} />
            </colgroup>
          ) : (
            <colgroup>
              <col style={{ width: '74%' }} />
              <col style={{ width: '26%' }} />
            </colgroup>
          )}
          <thead>
            <tr className="official-shade-bar">
              {showBoth ? (
                <>
                  <th className="text-center uppercase align-middle" colSpan={2}>
                    CFT COMMENTS - FOUNDRY
                  </th>
                  <th className="text-center uppercase align-middle" colSpan={2}>
                    CFT COMMENTS - MACHINE SHOP
                  </th>
                </>
              ) : showFoundryOnly ? (
                <th className="text-center uppercase align-middle" colSpan={2}>
                  CFT COMMENTS - FOUNDRY
                </th>
              ) : (
                <th className="text-center uppercase align-middle" colSpan={2}>
                  CFT COMMENTS - MACHINE SHOP
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {showBoth ? (
              <>
                <tr>
                  <td colSpan={2} className="align-top py-1.5">
                    <div className={boxMinHeightClass}>
                      <div className="font-semibold text-[10px] mb-1">
                        Feasibility: {isBlankTemplate ? '' : f.cftFoundryFeasibility}
                      </div>
                      <div className="whitespace-pre-wrap break-words leading-snug">
                        {f.cftCommentsFoundry}
                      </div>
                    </div>
                  </td>
                  <td colSpan={2} className="align-top py-1.5">
                    <div className={boxMinHeightClass}>
                      <div className="font-semibold text-[10px] mb-1">
                        Feasibility: {isBlankTemplate ? '' : f.cftMachineShopFeasibility}
                      </div>
                      <div className="whitespace-pre-wrap break-words leading-snug">
                        {f.cftCommentsMachineShop}
                      </div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="font-bold align-middle break-words">
                    CFT Leader Signature : {f.cftLeaderFoundrySign}
                  </td>
                  <td className="font-bold align-middle">Date : {f.cftLeaderFoundryDate}</td>
                  <td className="font-bold align-middle break-words">
                    CFT Leader Signature : {f.cftLeaderMachineShopSign}
                  </td>
                  <td className="font-bold align-middle">Date : {f.cftLeaderMachineShopDate}</td>
                </tr>
              </>
            ) : showFoundryOnly ? (
              <>
                <tr>
                  <td colSpan={2} className="align-top py-1.5">
                    <div className={boxMinHeightClass}>
                      <div className="font-semibold text-[10px] mb-1">
                        Feasibility: {f.cftFoundryFeasibility}
                      </div>
                      <div className="whitespace-pre-wrap break-words leading-snug">
                        {f.cftCommentsFoundry}
                      </div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="font-bold align-middle break-words">
                    CFT Leader Signature : {f.cftLeaderFoundrySign}
                  </td>
                  <td className="font-bold align-middle">Date : {f.cftLeaderFoundryDate}</td>
                </tr>
              </>
            ) : (
              <>
                <tr>
                  <td colSpan={2} className="align-top py-1.5">
                    <div className={boxMinHeightClass}>
                      <div className="font-semibold text-[10px] mb-1">
                        Feasibility: {f.cftMachineShopFeasibility}
                      </div>
                      <div className="whitespace-pre-wrap break-words leading-snug">
                        {f.cftCommentsMachineShop}
                      </div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="font-bold align-middle break-words">
                    CFT Leader Signature : {f.cftLeaderMachineShopSign}
                  </td>
                  <td className="font-bold align-middle">Date : {f.cftLeaderMachineShopDate}</td>
                </tr>
              </>
            )}
          </tbody>
        </table>

        {/* INTERNAL APPROVAL */}
        <table className={`official-paper-table${densityClass} table-fixed`}>
          <colgroup>
            <col style={{ width: '50%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '25%' }} />
          </colgroup>
          <tbody>
            <tr className="official-shade-bar">
              <td colSpan={3} className="text-center font-bold uppercase align-middle">
                INTERNAL APPROVAL
              </td>
            </tr>
            <tr>
              <td className="align-middle py-2 bg-white">
                <div className="flex items-center gap-12 px-1">
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.internalApprovalStatus === 'Approved'} /> Approved
                  </span>
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.internalApprovalStatus === 'Rejected'} /> Rejected
                  </span>
                </div>
              </td>
              <td className="text-center font-bold align-middle py-2 bg-white">
                Approving Authority
              </td>
              <td className="text-center font-bold align-middle py-2 bg-white">
                PLANT HEAD
              </td>
            </tr>
            <tr>
              <td className="align-middle py-2.5 bg-white">
                <div className="flex items-center px-1 break-words">
                  <Box checked={!isBlankTemplate && f.internalApprovalStatus === 'Others'} />
                  <span>
                    If others, specify:{' '}
                    {!isBlankTemplate && f.internalApprovalOtherText
                      ? f.internalApprovalOtherText
                      : ''}
                  </span>
                </div>
              </td>
              <td className="text-center align-middle py-2.5 bg-white">
                <div className="font-bold">Signature</div>
                {!isBlankTemplate && (f.approvingAuthority || f.approvingAuthoritySign) && (
                  <div className="mt-1 text-[10px] leading-snug break-words">
                    {f.approvingAuthoritySign || f.approvingAuthority}
                  </div>
                )}
              </td>
              <td className="text-center align-middle py-2.5 bg-white">
                <div className="font-bold">Signature</div>
                {!isBlankTemplate && f.plantHeadApproval === 'Approved' && f.plantHeadSign ? (
                  <div className="mt-1 text-[10px] leading-snug break-words">
                    <div className="font-bold">{f.plantHeadApproval}</div>
                    <div className="mt-0.5">{f.plantHeadSign}</div>
                  </div>
                ) : !isBlankTemplate ? (
                  <div className="mt-1 text-[9px] text-neutral-500">
                    {record.currentStage === 'CLOSURE'
                      ? 'Awaiting Plant Head Final Approval'
                      : 'Pending Final Approval (Forms 1–7)'}
                  </div>
                ) : null}
              </td>
            </tr>
          </tbody>
        </table>

        {/* CUSTOMER COMMUNICATION DETAIL (Fills remaining bottom space per PDF Page 1) */}
        <table className={`official-paper-table${densityClass} official-table-fill table-fixed`}>
          <tbody>
            <tr className="official-shade-bar">
              <td className="text-center font-bold uppercase align-middle">
                CUSTOMER COMMUNICATION DETAIL
              </td>
            </tr>
            <tr className="h-full">
              <td className="bg-white align-top py-2 h-full">
                <div className={`flex flex-col justify-between h-full ${isBlankTemplate ? 'min-h-[90px]' : 'min-h-[80px]'}`}>
                  <div className="whitespace-pre-wrap break-words leading-snug">
                    {f.customerCommunicationDetail}
                  </div>
                  {!isBlankTemplate && (
                    <div className={`${f.customerCommunicationDetail ? 'mt-2 pt-1.5 ' : ''}text-[10px] font-semibold flex justify-between gap-4`}>
                      <span>
                        Change Reflection in SOP:{' '}
                        {f.changeReflectionInSOP ? `Yes (${f.sopDocumentRef})` : 'No'}
                      </span>
                      <span>Forwarded To: {f.forwardedTo}</span>
                    </div>
                  )}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <OfficialDocFooter
        line1="QF/07/MRO-15, Rev.No: 03 dt 04.10.2021"
        indentClass="ml-1"
      />
    </div>
  );
}

export function PrintForm2Feasibility({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  const f = record.form2;
  const sections = [
    { name: 'Manufacturing Process / Product Requirement', minRows: 5 },
    { name: 'System Requirement', minRows: 4 },
    { name: 'Inspection Requirement', minRows: 4 },
    { name: 'Any Other Requirement', minRows: 4 },
  ] as const;

  const existingSigs = Array.isArray(f.cftSignatures) ? f.cftSignatures : [];
  const sigSlots = Array.from({ length: Math.max(6, existingSigs.length) }, (_, idx) =>
    existingSigs[idx] || {
      slot: idx + 1,
      name: '',
      department: '',
      role: '',
      signed: false,
      date: '',
    },
  );

  const totalReqRows = sections.reduce((sum, sec) => {
    const actualCount = f.requirements.filter((r) => r.section === sec.name).length;
    return sum + Math.max(actualCount, isBlankTemplate ? sec.minRows : 1);
  }, 0);
  const totalChars =
    f.requirements.reduce((sum, r) => sum + (r.description?.length || 0), 0) +
    (f.additionalResourceRequirement?.length || 0) +
    (f.comments?.length || 0);
  const reqTableDensity =
    totalReqRows >= 19 || totalChars >= 1400
      ? 'official-table-dense'
      : totalReqRows <= 6 && totalChars < 550
        ? ''
        : 'official-table-compact';
  const reqRowPy =
    totalReqRows <= 6 && totalChars < 550
      ? 'py-2.5'
      : totalReqRows >= 19 || totalChars >= 1400
        ? 'py-1'
        : 'py-1.5';

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 2 Header: Top Row Logo + SL. No / Date; Second Row Centered Title */}
        <table className="official-paper-table table-fixed">
          <colgroup>
            <col style={{ width: '64%' }} />
            <col style={{ width: '36%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td className="align-middle bg-white py-2 px-2.5">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/aistudio/SakthiLogo_37b22494.png"
                    alt="Sakthi Auto"
                    className="h-9 w-auto object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-[11px] font-bold leading-tight uppercase">
                    SAKTHI
                    <br />
                    AUTO COMPONENT
                    <br />
                    LIMITED
                  </div>
                </div>
              </td>
              <td className="align-middle text-[10px] bg-white py-2 px-2.5">
                <div className="grid grid-cols-12 items-center gap-1">
                  <div className="col-span-5 leading-tight">
                    <strong>SL. No</strong>
                    <div className="text-[9px]">(of Change Request)</div>
                  </div>
                  <div className="col-span-7 break-words">
                    : {isBlankTemplate ? '' : f.slNo}
                  </div>
                </div>
                <div className="mt-1.5 grid grid-cols-12 items-center gap-1">
                  <div className="col-span-5">
                    <strong>Date</strong>
                  </div>
                  <div className="col-span-7">: {isBlankTemplate ? '' : f.date}</div>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="text-center align-middle py-2.5 bg-white">
                <div className="text-[15px] font-bold tracking-wide uppercase">
                  FEASIBILITY REPORT FOR CHANGE REQUEST
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Metadata Rows */}
        <table className="official-paper-table table-fixed">
          <tbody>
            <tr>
              <td className="align-middle bg-white">
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7 break-words">
                    <strong>FROM :</strong> {f.from}
                  </div>
                  <div className="col-span-5 break-words">
                    <strong>TO :</strong> {f.to}
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td className="align-middle bg-white break-words">
                <strong>Part Name :-</strong> {f.partName}
              </td>
            </tr>
            <tr>
              <td className="align-middle bg-white break-words">
                <strong>Part No :-</strong> {f.partNo}
              </td>
            </tr>
            <tr>
              <td className="align-middle bg-white break-words">
                <strong>Customer :-</strong> {f.customer}
              </td>
            </tr>
            <tr>
              <td className="align-middle bg-white">
                <div className="font-bold leading-tight">CATEGORY OF CHANGE</div>
                <div className="text-[10px] leading-tight mt-0.5">
                  (as per the change request){f.categoryOfChange ? ` : ${f.categoryOfChange}` : ''}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Requirements Grid */}
        <table className={`official-paper-table ${reqTableDensity} table-fixed`.trim()}>
          <colgroup>
            <col style={{ width: '26%' }} />
            <col style={{ width: '54%' }} />
            <col style={{ width: '20%' }} />
          </colgroup>
          <thead>
            <tr className="text-center bg-white">
              <th className="align-middle"></th>
              <th className="uppercase align-middle">REQUIREMENTS OF THE CHANGE</th>
              <th className="uppercase align-middle">
                FEASIBLE /
                <br />
                NOT FEASIBLE
              </th>
            </tr>
          </thead>
          <tbody>
            {sections.map((sec) => {
              const actual = f.requirements.filter((r) => r.section === sec.name);
              const totalRows = isBlankTemplate
                ? Math.max(actual.length, sec.minRows)
                : Math.max(actual.length, 1);
              return (
                <React.Fragment key={sec.name}>
                  {Array.from({ length: totalRows }).map((_, idx) => {
                    const item = actual[idx];
                    return (
                      <tr key={`${sec.name}-${idx}`}>
                        {idx === 0 && (
                          <td
                            rowSpan={totalRows}
                            className="font-semibold align-middle text-center bg-white px-2"
                          >
                            {sec.name}
                          </td>
                        )}
                        <td className={`align-middle text-left whitespace-pre-wrap break-words bg-white ${reqRowPy}`}>
                          {item ? item.description : isBlankTemplate ? '\u00A0' : '—'}
                        </td>
                        <td className={`text-center align-middle font-semibold bg-white ${reqRowPy}`}>
                          {isBlankTemplate || !item || item.decision === 'Pending'
                            ? isBlankTemplate
                              ? ''
                              : item
                                ? item.decision
                                : '—'
                            : item.decision}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        {/* Continuous vertical column dividers filling remaining space before footer block */}
        <OfficialGridFiller colWidths={['26%', '54%', '20%']} />

        {/* Additional Resource, Conclusion, Signatures & Comments anchored to bottom of A4 sheet */}
        <table className="official-paper-table official-table-compact official-table-footer-separated table-fixed">
          <colgroup>
            <col style={{ width: '25%' }} />
            <col style={{ width: '75%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td colSpan={2} className="bg-white align-top py-1.5">
                <div className={isBlankTemplate || totalReqRows <= 6 ? 'min-h-[48px]' : ''}>
                  <div className="font-semibold leading-snug">
                    Additional Manufacturing or Inspection or other Resource requirement at Foundry / Machine Shop
                  </div>
                  {f.additionalResourceRequirement ? (
                    <div className="mt-1 whitespace-pre-wrap break-words leading-snug">
                      {f.additionalResourceRequirement}
                    </div>
                  ) : null}
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="py-2 bg-white align-middle">
                <div className="flex items-center justify-between gap-4">
                  <div className="font-bold">CONCLUSION :</div>
                  <div className="w-[28%] space-y-1 font-semibold">
                    <div className="flex items-center">
                      <Box checked={!isBlankTemplate && f.conclusion === 'FEASIBLE'} /> FEASIBLE
                    </div>
                    <div className="flex items-center">
                      <Box checked={!isBlankTemplate && f.conclusion === 'NOT FEASIBLE'} /> NOT FEASIBLE
                    </div>
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td className="font-bold align-middle text-center bg-white">
                CFT MEMBERS SIGN /
                <br />
                DATE
              </td>
              <td className="bg-white align-middle">
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 py-0.5">
                  <div>
                    {sigSlots.slice(0, 3).map((s) => (
                      <div key={s.slot} className="py-0.5 break-words">
                        {s.slot}. {s.name} {s.signed && s.date ? `(${s.date})` : ''}
                      </div>
                    ))}
                  </div>
                  <div>
                    {sigSlots.slice(3, 6).map((s) => (
                      <div key={s.slot} className="py-0.5 break-words">
                        {s.slot}. {s.name} {s.signed && s.date ? `(${s.date})` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-top py-1.5">
                <div className={`grid grid-cols-12 gap-4 ${isBlankTemplate || totalReqRows <= 6 ? 'min-h-[58px]' : ''}`}>
                  <div className="col-span-7">
                    <strong>COMMENTS :-</strong>
                    <div className="mt-1 whitespace-pre-wrap break-words leading-relaxed">
                      {f.comments}
                    </div>
                  </div>
                  <div className="col-span-5">
                    <strong>FORWARDED TO :</strong> {f.forwardedTo}
                    {!isBlankTemplate && f.acknowledgementStatus ? (
                      <div className="mt-1 text-[10px]">
                        Acknowledgement: {f.acknowledgementStatus}{' '}
                        {f.acknowledgementDate ? `(${f.acknowledgementDate})` : ''}
                      </div>
                    ) : null}
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <OfficialDocFooter
        line1="QF / 07 / MRO - 02"
        line2="10 / 06 / 2015"
        indentClass="ml-4"
      />
    </div>
  );
}

export function PrintForm3RiskAnalysis({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  const f = record.form3;
  const displayedRows = isBlankTemplate ? f.riskRows : getActiveRiskRows(f.riskRows);

  const groupedMeta = displayedRows.map((row, idx) => {
    const isFirstInGroup = idx === 0 || displayedRows[idx - 1].category !== row.category;
    let span = 0;
    if (isFirstInGroup) {
      for (let i = idx; i < displayedRows.length && displayedRows[i].category === row.category; i++) {
        span++;
      }
    }
    return { row, isFirstInGroup, span };
  });

  const existingSigs = Array.isArray(f.cftSignatures) ? f.cftSignatures : [];
  const sigSlots = Array.from({ length: Math.max(6, existingSigs.length) }, (_, idx) =>
    existingSigs[idx] || {
      slot: idx + 1,
      name: '',
      department: '',
      signed: false,
      date: '',
    },
  );

  const riskRowCount = displayedRows.length;
  const riskChars = displayedRows.reduce(
    (sum, r) =>
      sum +
      (r.riskPoint?.length || 0) +
      (r.controlMethod?.length || 0) +
      (r.effectOnQCD?.length || 0) +
      (r.actions?.length || 0),
    0,
  );
  const riskTableDensity =
    riskRowCount >= 11 || riskChars >= 1400
      ? 'official-table-dense'
      : riskRowCount <= 5 && riskChars < 750
        ? ''
        : 'official-table-compact';
  const riskCellPy =
    riskRowCount <= 5 && riskChars < 750
      ? 'py-3'
      : riskRowCount >= 11 || riskChars >= 1400
        ? 'py-1'
        : 'py-2';
  const riskColWidths = ['11%', '18.5%', '14%', '5.5%', '5.5%', '5.5%', '5.5%', '14%', '20.5%'];

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 3 Header: Pure white, Logo left, centered bold RISK ANALYSIS CHECK SHEET */}
        <OfficialHeader title="RISK ANALYSIS CHECK SHEET" leftWidth="27%" />

        <table className="official-paper-table table-fixed">
          <colgroup>
            <col style={{ width: '54%' }} />
            <col style={{ width: '46%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td className="align-middle bg-white break-words">
                <strong>PART NAME :</strong> {f.partName}
              </td>
              <td className="align-middle bg-white break-words">
                <strong>CUSTOMER :</strong> {f.customer}
              </td>
            </tr>
            <tr>
              <td className="align-middle bg-white break-words">
                <strong>PART NO. :</strong> {f.partNo}
              </td>
              <td className="align-middle bg-white">
                <strong>DATE :</strong> {f.date}
              </td>
            </tr>
          </tbody>
        </table>

        <table className={`official-paper-table ${riskTableDensity} table-fixed`.trim()}>
          <colgroup>
            {riskColWidths.map((w, idx) => (
              <col key={idx} style={{ width: w }} />
            ))}
          </colgroup>
          <thead>
            <tr className="text-center bg-white">
              <th rowSpan={2} className="align-middle">
                CATEGORY
              </th>
              <th rowSpan={2} className="align-middle">
                RISK POINTS
              </th>
              <th rowSpan={2} className="align-middle">
                CONTROL
                <br />
                METHOD
              </th>
              <th colSpan={4} className="align-middle">
                RISK
              </th>
              <th className="align-middle">EFFECT ON</th>
              <th rowSpan={2} className="align-middle">
                ACTIONS
              </th>
            </tr>
            <tr className="text-center bg-white">
              <th className="text-[8.5px] align-middle px-0.5">HIGH</th>
              <th className="text-[8.5px] align-middle px-0.5">LOW</th>
              <th className="text-[8.5px] align-middle px-0.5">MEDIUM</th>
              <th className="text-[8.5px] align-middle px-0.5">NA</th>
              <th className="text-[8.5px] align-middle">QCD</th>
            </tr>
          </thead>
          <tbody>
            {groupedMeta.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-[10px] text-[#444444] bg-white">
                  No applicable risk points added for this change request.
                </td>
              </tr>
            ) : (
              groupedMeta.map(({ row, isFirstInGroup, span }) => (
                <tr key={row.id}>
                  {isFirstInGroup && (
                    <td rowSpan={span} className="font-semibold text-center align-middle bg-white">
                      {row.category}
                    </td>
                  )}
                  <td className={`bg-white align-top whitespace-pre-wrap break-words ${riskCellPy}`}>{row.riskPoint}</td>
                  <td className={`bg-white align-top whitespace-pre-wrap break-words ${riskCellPy}`}>{row.controlMethod}</td>
                  <td className="text-center align-middle font-bold text-[12px] bg-white">
                    {!isBlankTemplate && row.riskLevel === 'HIGH' ? '✓' : ''}
                  </td>
                  <td className="text-center align-middle font-bold text-[12px] bg-white">
                    {!isBlankTemplate && row.riskLevel === 'LOW' ? '✓' : ''}
                  </td>
                  <td className="text-center align-middle font-bold text-[12px] bg-white">
                    {!isBlankTemplate && row.riskLevel === 'MEDIUM' ? '✓' : ''}
                  </td>
                  <td className="text-center align-middle font-bold text-[12px] bg-white">
                    {!isBlankTemplate && row.riskLevel === 'NA' ? '✓' : ''}
                  </td>
                  <td className={`bg-white align-top whitespace-pre-wrap break-words ${riskCellPy}`}>{row.effectOnQCD}</td>
                  <td className={`bg-white align-top whitespace-pre-wrap break-words ${riskCellPy}`}>{row.actions}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Extend risk table column grid seamlessly down to footer block */}
        <OfficialGridFiller colWidths={riskColWidths} />

        <table className="official-paper-table official-table-compact official-table-footer-separated table-fixed">
          <colgroup>
            <col style={{ width: '48%' }} />
            <col style={{ width: '52%' }} />
          </colgroup>
          <tbody>
            {/* Conclusion — pure white matching PDF Page 3 */}
            <tr>
              <td colSpan={2} className="bg-white align-top py-2">
                <div className="min-h-[28px]">
                  <span className="font-semibold underline">Conclusion</span>
                </div>
              </td>
            </tr>
            <tr>
              <td className="align-middle py-2.5 bg-white">
                <div className="flex items-center gap-6 px-2">
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.conclusion === 'Acceptable'} /> Acceptable
                  </span>
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.conclusion === 'Not Acceptable'} /> Not Acceptable
                  </span>
                </div>
              </td>
              <td className="align-middle py-2.5 bg-white">
                <div className="flex items-center gap-3 px-1">
                  <span className="font-bold">Overall Risk level -</span>
                  <div className="inline-flex border border-black bg-white">
                    {(['H', 'L', 'M'] as const).map((lvl, i) => {
                      const active = !isBlankTemplate && f.overallRiskLevel === lvl;
                      return (
                        <span
                          key={lvl}
                          className={`inline-flex items-center justify-center w-10 h-5 text-[11px] font-bold ${
                            i > 0 ? 'border-l border-black' : ''
                          } ${active ? 'bg-black text-white' : 'bg-white text-black'}`}
                          style={
                            active
                              ? {
                                  backgroundColor: '#111111',
                                  color: '#ffffff',
                                  boxShadow: 'inset 0 0 0 999px #111111',
                                }
                              : undefined
                          }
                        >
                          {lvl}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </td>
            </tr>

            {/* CFT Members Signature — pure white matching PDF Page 3 */}
            <tr className="bg-white">
              <td colSpan={2} className="bg-white align-middle py-2.5">
                <div className="grid grid-cols-12 gap-2 min-h-[68px]">
                  <div className="col-span-4 font-semibold self-start">
                    CFT Members Signature :
                  </div>
                  <div className="col-span-4 space-y-2.5">
                    {sigSlots.slice(0, 3).map((s) => (
                      <div key={s.slot} className="break-words">
                        {s.slot}) {s.name}
                      </div>
                    ))}
                  </div>
                  <div className="col-span-4 space-y-2.5">
                    {sigSlots.slice(3, 6).map((s) => (
                      <div key={s.slot} className="break-words">
                        {s.slot}) {s.name}
                      </div>
                    ))}
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <OfficialDocFooter
        line1="QF/07/MKT-14, Rev.No.02 dt 13.02.2019"
        indentClass="ml-0.5"
      />
    </div>
  );
}

export function PrintForm4TimingPlan({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  const rawF = record.form4 || ({} as typeof record.form4);
  const flags = Array.isArray(rawF.productTypeFlags) ? rawF.productTypeFlags : [];
  const monthLabels =
    Array.isArray(rawF.monthLabels) && rawF.monthLabels.length === 6
      ? rawF.monthLabels
      : ['', '', '', '', '', ''];
  const normWks = (arr: unknown) =>
    Array.isArray(arr) ? Array.from({ length: 24 }, (_, i) => Boolean(arr[i])) : Array.from({ length: 24 }, () => false);
  const activities = Array.isArray(rawF.activities) ? rawF.activities : [];
  const reviewMode = Array.isArray(rawF.reviewMode) ? rawF.reviewMode : [];
  const cftMembers = Array.from({ length: 6 }, (_, i) =>
    Array.isArray(rawF.cftMembers) ? rawF.cftMembers[i] || '' : '',
  );
  const f = {
    ...rawF,
    productTypeFlags: flags,
    monthLabels,
    customerTimelineWeeks: normWks(rawF.customerTimelineWeeks),
    internalTimelineWeeks: normWks(rawF.internalTimelineWeeks),
    tier2TimelineWeeks: normWks(rawF.tier2TimelineWeeks),
    activities: activities.map((act, i) => ({
      ...act,
      id: act?.id || `tp-print-${i}`,
      plannedWeeks: normWks(act?.plannedWeeks),
      actualWeeks: normWks(act?.actualWeeks),
    })),
    reviewMode,
    cftMembers,
  };
  const isSparseTiming = f.activities.length <= 6;
  const timingDensityClass = isSparseTiming ? 'official-table-compact' : 'official-table-dense';

  return (
    <div className="official-paper-sheet official-page-landscape">
      <div className="official-form-frame">
        {/* PDF Page 4 Header: Pure white, SAKTHI AUTO left, TIMING PLAN center, AA/A & B/C right */}
        <OfficialHeader
          title="TIMING PLAN"
          shortBrand
          leftWidth="16%"
          rightWidth="34%"
          rightBlock={
            <div className="flex items-center justify-between gap-2 text-[9px] leading-tight">
              <div className="flex items-center gap-1.5">
                <div className="text-center">
                  <div className="font-bold">AA</div>
                  <Box checked={!isBlankTemplate && f.productTypeFlags.includes('AA')} />
                </div>
                <div className="text-center">
                  <div className="font-bold">A</div>
                  <Box checked={!isBlankTemplate && f.productTypeFlags.includes('A')} />
                </div>
                <div className="font-semibold">New Product</div>
              </div>
              <div className="flex items-center gap-1.5 border-l border-black pl-2">
                <div className="text-center">
                  <div className="font-bold">B</div>
                  <Box checked={!isBlankTemplate && f.productTypeFlags.includes('B')} />
                </div>
                <div className="text-center">
                  <div className="font-bold">C</div>
                  <Box checked={!isBlankTemplate && f.productTypeFlags.includes('C')} />
                </div>
                <div className="font-semibold leading-tight">
                  Process/Product
                  <br />
                  Change
                </div>
              </div>
            </div>
          }
        />

        {/* PDF Page 4 Metadata Row: 4 columns on pure white */}
        <table className="official-paper-table table-fixed text-[9.5px]">
          <colgroup>
            <col style={{ width: '27%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '23%' }} />
            <col style={{ width: '25%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td className="bg-white align-top break-words">
                <div>
                  <strong>Project Name:</strong> {f.projectName}
                </div>
                <div className="mt-1">
                  <strong>Customer:</strong> {f.customer}
                </div>
              </td>
              <td className="bg-white align-top break-words">
                <div>
                  <strong>Drg.No / Part No :</strong> {f.drawingPartNo}
                </div>
                <div className="mt-1">
                  <strong>Product Name:</strong> {f.productName}
                </div>
              </td>
              <td className="bg-white align-top">
                <strong>Prepared Date:</strong> {f.preparedDate}
              </td>
              <td className="bg-white align-top">
                <div className="flex justify-between gap-2">
                  <span>
                    <strong>Last Rev Date :</strong> {f.lastRevDate}
                  </span>
                  <span>
                    <strong>Rev :</strong> {f.revision}
                  </span>
                </div>
                <div className="mt-1">
                  <strong>Page :</strong> {isBlankTemplate ? '    of' : '1 of 1'}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Timing Grid — fixed A4 Landscape column proportions so all 24 weeks fit cleanly */}
        <table className={`official-paper-table ${timingDensityClass} table-fixed`}>
          <colgroup>
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '6%' }} />
            <col style={{ width: '2%' }} />
            {Array.from({ length: 24 }).map((_, idx) => (
              <col key={`wk-col-${idx}`} style={{ width: '2.4%' }} />
            ))}
            <col style={{ width: '13.9%' }} />
          </colgroup>
          <thead>
            <tr className="text-center bg-white">
              <th rowSpan={2} colSpan={4} className="align-middle">
                Activity (Major milestones)
              </th>
              {f.monthLabels.map((m, i) => (
                <th key={i} colSpan={4} className="text-left px-1 align-middle truncate">
                  Month : {m}
                </th>
              ))}
              <th rowSpan={2} className="align-middle">
                Remarks
              </th>
            </tr>
            <tr className="text-center bg-white">
              {f.monthLabels.map((_, mIdx) =>
                ['Ist', 'IInd', 'IIIrd', 'IVth'].map((w, wIdx) => (
                  <th
                    key={`${mIdx}-${wIdx}`}
                    className="px-0 text-[7px] font-semibold align-middle leading-tight"
                  >
                    {w}
                    <br />
                    Wk
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Customer Time line', f.customerTimelineWeeks, f.customerTimelineRemarks],
                ['Internal time line', f.internalTimelineWeeks, f.internalTimelineRemarks],
                [
                  'Tier 2 (Sub supplier) Time line if applicable',
                  f.tier2TimelineWeeks,
                  f.tier2TimelineRemarks,
                ],
              ] as const
            ).map(([lbl, wks, rem]) => (
              <tr key={lbl}>
                <td colSpan={4} className="bg-white align-middle">
                  {lbl}
                </td>
                {wks.map((on, i) => (
                  <td
                    key={i}
                    className={!isBlankTemplate && on ? 'bg-[#3B82F6]' : 'bg-white'}
                    style={
                      !isBlankTemplate && on
                        ? { backgroundColor: '#3B82F6', boxShadow: 'inset 0 0 0 999px #3B82F6' }
                        : undefined
                    }
                  />
                ))}
                <td className="bg-white align-middle break-words">{rem}</td>
              </tr>
            ))}

            <tr className="text-center font-bold bg-white">
              <th rowSpan={2} className="align-middle leading-tight">
                APQP
                <br />
                Phases
              </th>
              <th rowSpan={2} className="align-middle">
                Activity
              </th>
              <th rowSpan={2} colSpan={2} className="align-middle leading-tight text-[7.5px] px-0.5">
                Applica-
                <br />
                bility
              </th>
              {f.monthLabels.map((m, i) => (
                <th key={`m2-${i}`} colSpan={4} className="text-left px-1 align-middle truncate">
                  Month : {m}
                </th>
              ))}
              <th rowSpan={2} className="align-middle">
                Remarks
              </th>
            </tr>
            <tr className="text-center font-semibold bg-white">
              {f.monthLabels.map((_, mIdx) =>
                ['Ist', 'IInd', 'IIIrd', 'IVth'].map((w, wIdx) => (
                  <th
                    key={`w2-${mIdx}-${wIdx}`}
                    className="px-0 text-[7px] align-middle leading-tight"
                  >
                    {w}
                    <br />
                    Wk
                  </th>
                )),
              )}
            </tr>

            {f.activities.map((act, actIdx) => (
              <React.Fragment key={act.id}>
                <tr>
                  {actIdx === 0 && (
                    <td
                      rowSpan={f.activities.length * 2}
                      className="font-bold text-center align-middle bg-white"
                    >
                      I Phase
                    </td>
                  )}
                  <td rowSpan={2} className="align-middle bg-white break-words">
                    {act.activity} {act.isCritical ? '***' : ''}
                  </td>
                  <td rowSpan={2} className="text-center text-[8px] px-1 align-middle bg-white">
                    {act.applicability}
                  </td>
                  <td className="text-center font-bold px-0.5 align-middle bg-white">P</td>
                  {act.plannedWeeks.map((on, i) => (
                    <td
                      key={i}
                      className={!isBlankTemplate && on ? 'bg-[#F28C00]' : 'bg-white'}
                      style={
                        !isBlankTemplate && on
                          ? { backgroundColor: '#F28C00', boxShadow: 'inset 0 0 0 999px #F28C00' }
                          : undefined
                      }
                    />
                  ))}
                  <td rowSpan={2} className="bg-white align-middle break-words">
                    {act.remarks}
                  </td>
                </tr>
                <tr>
                  <td className="text-center font-bold px-0.5 align-middle bg-white">A</td>
                  {act.actualWeeks.map((on, i) => (
                    <td
                      key={i}
                      className={!isBlankTemplate && on ? 'bg-[#16A34A]' : 'bg-white'}
                      style={
                        !isBlankTemplate && on
                          ? { backgroundColor: '#16A34A', boxShadow: 'inset 0 0 0 999px #16A34A' }
                          : undefined
                      }
                    />
                  ))}
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>

        <div className="flex-1 bg-white min-h-0" />

        {/* Footer — anchored to bottom of A4 Landscape frame */}
        <table className="official-paper-table official-table-compact official-table-footer-separated table-fixed">
          <colgroup>
            <col style={{ width: '34%' }} />
            <col style={{ width: '34%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td colSpan={4} className="text-center font-bold bg-white align-middle">
                REVIEWED BY
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="bg-white align-middle">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-6">
                    <span className="inline-flex items-center gap-1">
                      Initial Plan <Box checked={!isBlankTemplate && f.reviewMode.includes('Initial Plan')} />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      Actual status <Box checked={!isBlankTemplate && f.reviewMode.includes('Actual Status')} />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      Plan for the remaining activities{' '}
                      <Box checked={!isBlankTemplate && f.reviewMode.includes('Plan for Remaining')} />
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[8.5px]">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="inline-block w-2.5 h-2.5 border border-[#1a1a1a]"
                        style={{ backgroundColor: '#3B82F6', boxShadow: 'inset 0 0 0 999px #3B82F6' }}
                      />
                      Milestones
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="inline-block w-2.5 h-2.5 border border-[#1a1a1a]"
                        style={{ backgroundColor: '#F28C00', boxShadow: 'inset 0 0 0 999px #F28C00' }}
                      />
                      P : Planned
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="inline-block w-2.5 h-2.5 border border-[#1a1a1a]"
                        style={{ backgroundColor: '#16A34A', boxShadow: 'inset 0 0 0 999px #16A34A' }}
                      />
                      A : Actual
                    </span>
                    <span className="ml-1">
                      <strong>*** =</strong> Critical process, it will affect the customer milestone
                    </span>
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td rowSpan={2} className="bg-white align-top">
                <div className="flex gap-3">
                  <strong className="shrink-0">CFT Members</strong>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 flex-1">
                    <div>
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="break-words">
                          {i + 1}. {f.cftMembers[i] || ''}
                        </div>
                      ))}
                    </div>
                    <div>
                      {[3, 4, 5].map((i) => (
                        <div key={i} className="break-words">
                          {i + 1}. {f.cftMembers[i] || ''}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </td>
              <td colSpan={3} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                <div className={isBlankTemplate ? 'min-h-[32px]' : ''}>
                  <strong>Remarks:</strong> {f.remarks}
                </div>
              </td>
            </tr>
            <tr>
              <td className="bg-white align-middle">
                <div className="flex items-center justify-between font-bold">
                  <span>Go for next Phase</span>
                  <span className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center">
                      <Box checked={!isBlankTemplate && f.goForNextPhase === 'Yes'} /> Yes
                    </span>
                    <span className="inline-flex items-center">
                      <Box checked={!isBlankTemplate && f.goForNextPhase === 'No'} /> No
                    </span>
                  </span>
                </div>
              </td>
              <td className="text-center bg-white align-bottom">
                <div className="text-[9px] min-h-[14px] break-words">{f.cftLeaderSign}</div>
                <div className="font-semibold">CFT Leader</div>
              </td>
              <td className="text-center bg-white align-bottom">
                <div className="text-[9px] min-h-[14px] break-words">
                  {!isBlankTemplate && record.overallStatus === 'Closed' ? f.plantHeadSign : ''}
                </div>
                <div className="font-semibold">Plant Head</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <OfficialDocFooter
        line1="QF/07/MKT-08, Rev.No : 05 dt : 01.12.2024"
        rightText="Page 1 of 1"
        indentClass="ml-3"
      />
    </div>
  );
}

export function PrintForm5Checklist({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  const f = record.form5;
  const sortedItems = [...f.items].sort((a, b) => a.page - b.page);
  const evaluatedItems = sortedItems.filter((i) => i.isAffected === 'Yes' || i.isAffected === 'No');
  const displayedItems = isBlankTemplate
    ? sortedItems
    : evaluatedItems.length > 0
      ? evaluatedItems
      : sortedItems.filter((i) => i.isAffected === 'Yes');

  const coreSignOffs = [0, 1, 2].map(
    (idx) => f.signOffs?.[idx] || { sign: '', name: '', title: '' },
  );

  // Paginate onto exact A4 Landscape sheets with text-aware height estimation
  const pages: Array<{ items: typeof displayedItems; showFooter: boolean }> = (() => {
    if (isBlankTemplate) {
      // Official 4-page blank format matching PDF Pages 5-8 (1 stage per A4 Landscape sheet)
      return ([1, 2, 3, 4] as const).map((stageNum) => ({
        items: displayedItems.filter((item) => item.page === stageNum),
        showFooter: stageNum === 4,
      }));
    }

    if (displayedItems.length === 0) {
      return [{ items: [], showFooter: true }];
    }

    const estimateLines = (item: (typeof displayedItems)[number]) =>
      Math.max(
        1,
        Math.ceil((item.impactArea?.length || 0) / 34),
        Math.ceil((item.actionComments?.length || 0) / 28),
        Math.ceil((item.responsibility?.length || 0) / 18),
        Math.ceil((item.remarks?.length || 0) / 16),
      );

    const pagesResult: Array<{ items: typeof displayedItems; showFooter: boolean }> = [];
    let currentItems: typeof displayedItems = [];
    let currentLines = 0;

    for (let idx = 0; idx < displayedItems.length; idx++) {
      const item = displayedItems[idx];
      const itemWeight = estimateLines(item) + 1;
      if (currentItems.length > 0 && currentLines + itemWeight > 22) {
        pagesResult.push({ items: currentItems, showFooter: false });
        currentItems = [item];
        currentLines = itemWeight;
      } else {
        currentItems.push(item);
        currentLines += itemWeight;
      }
    }

    if (currentItems.length > 0) {
      // Ensure final page has room for the footer block (~10 lines equivalent)
      if (currentLines > 13 && currentItems.length > 1) {
        const carryCount = Math.min(2, currentItems.length - 1);
        const splitIdx = currentItems.length - carryCount;
        pagesResult.push({ items: currentItems.slice(0, splitIdx), showFooter: false });
        pagesResult.push({ items: currentItems.slice(splitIdx), showFooter: true });
      } else {
        pagesResult.push({ items: currentItems, showFooter: true });
      }
    }

    return pagesResult;
  })();

  const totalPages = pages.length;
  const checklistColWidths = ['23%', '4.5%', '4.5%', '20%', '12%', '7%', '7%', '6%', '6%', '10%'];

  return (
    <>
      {pages.map((pg, pageIdx) => {
        const pageNumStr = String(pageIdx + 1).padStart(2, '0');
        const totalPagesStr = String(totalPages).padStart(2, '0');
        const checklistPadY =
          !isBlankTemplate && pg.items.length > 0 && pg.items.length <= 4
            ? 'py-2.5'
            : !isBlankTemplate && pg.items.length > 8
              ? 'py-1'
              : 'py-1.5';
        return (
          <div key={`checklist-page-${pageIdx}`} className="official-paper-sheet official-page-landscape">
            <div className="official-form-frame">
              {/* PDF Pages 5-8 Header: Pure white, Logo + SAKTHI AUTO COMPONENT LIMITED left, centered title */}
              <OfficialHeader
                title="CHECKLIST FOR MANAGING AND TRACKING CHANGE"
                leftWidth="24%"
              />

              {pageIdx === 0 && (
                <table className="official-paper-table official-table-compact table-fixed">
                  <colgroup>
                    <col style={{ width: '50%' }} />
                    <col style={{ width: '50%' }} />
                  </colgroup>
                  <tbody>
                    <tr>
                      <td className="bg-white align-middle break-words">
                        <strong>PRODUCT CODE :-</strong> {f.productCode}
                      </td>
                      <td className="bg-white align-middle break-words">
                        <strong>CUSTOMER NAME :-</strong> {f.customerName}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-white align-middle break-words">
                        <strong>PRODUCT DESCRIPTION :-</strong> {f.productDescription}
                      </td>
                      <td className="bg-white align-middle break-words">
                        <strong>CUSTOMER PART NO :-</strong> {f.customerPartNo}
                        {!isBlankTemplate && f.changeCategoryType ? (
                          <>
                            {' '}
                            &nbsp;|&nbsp; <strong>CHANGE TYPE :-</strong> {f.changeCategoryType}
                          </>
                        ) : null}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              <table className="official-paper-table official-table-compact table-fixed">
                <colgroup>
                  {checklistColWidths.map((w, idx) => (
                    <col key={idx} style={{ width: w }} />
                  ))}
                </colgroup>
                <thead>
                  <tr className="text-center bg-white">
                    <th rowSpan={2} className="align-middle">
                      Impact of Change to be considered on
                    </th>
                    <th colSpan={2} className="align-middle">
                      Is affected ?
                    </th>
                    <th rowSpan={2} className="align-middle">
                      Action Comments
                    </th>
                    <th rowSpan={2} className="align-middle">
                      Responsibility
                    </th>
                    <th colSpan={2} className="align-middle">
                      Date
                    </th>
                    <th colSpan={2} className="align-middle">
                      Documents Changed
                    </th>
                    <th rowSpan={2} className="align-middle">
                      Remarks
                    </th>
                  </tr>
                  <tr className="text-center bg-white">
                    <th className="align-middle">Yes</th>
                    <th className="align-middle">No</th>
                    <th className="align-middle">Reqd.</th>
                    <th className="align-middle">Actual</th>
                    <th className="align-middle">Doc. No.</th>
                    <th className="align-middle">Cur. Rev.</th>
                  </tr>
                </thead>
                <tbody>
                  {pg.items.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-6 italic bg-white align-middle">
                        No affected changes added across Stages 1 to 4.
                      </td>
                    </tr>
                  ) : (
                    pg.items.map((item) => (
                      <tr key={item.id}>
                        <td className={`bg-white align-top whitespace-pre-wrap break-words ${checklistPadY}`}>
                          {item.impactArea}
                        </td>
                        <td className={`text-center font-bold bg-white align-middle ${checklistPadY}`}>
                          {!isBlankTemplate && item.isAffected === 'Yes' ? '✓' : ''}
                        </td>
                        <td className={`text-center font-bold bg-white align-middle ${checklistPadY}`}>
                          {!isBlankTemplate && item.isAffected === 'No' ? '✓' : ''}
                        </td>
                        <td className={`bg-white align-top whitespace-pre-wrap break-words ${checklistPadY}`}>
                          {item.actionComments}
                        </td>
                        <td className={`bg-white align-top whitespace-pre-wrap break-words ${checklistPadY}`}>
                          {item.responsibility}
                        </td>
                        <td className={`text-center bg-white align-middle ${checklistPadY}`}>{item.reqdDate}</td>
                        <td className={`text-center bg-white align-middle ${checklistPadY}`}>{item.actualDate}</td>
                        <td className={`text-center bg-white align-middle break-words ${checklistPadY}`}>
                          {item.docNo}
                        </td>
                        <td className={`text-center bg-white align-middle break-words ${checklistPadY}`}>
                          {item.curRev}
                        </td>
                        <td className={`bg-white align-top whitespace-pre-wrap break-words ${checklistPadY}`}>
                          {item.remarks}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <OfficialGridFiller colWidths={checklistColWidths} />

              {/* Final Page Footer Block — anchored to bottom of A4 Landscape sheet */}
              {pg.showFooter && (
                <table className="official-paper-table official-table-compact official-table-footer-separated table-fixed">
                  <colgroup>
                    <col style={{ width: '25%' }} />
                    <col style={{ width: '25%' }} />
                    <col style={{ width: '25%' }} />
                    <col style={{ width: '25%' }} />
                  </colgroup>
                  <tbody>
                    <tr>
                      <td colSpan={4} className="bg-white align-middle">
                        <strong>
                          Actual date of implementation of change (By CFT &amp; Planning):
                        </strong>{' '}
                        {f.actualImplementationDate}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                        <div className={isBlankTemplate ? 'min-h-[26px]' : ''}>
                          <strong>
                            Actions taken / Proposed on the Stock produce prior to modification (Product changes only):
                          </strong>{' '}
                          {f.actionsOnStockProduced}
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                        <div className={isBlankTemplate ? 'min-h-[26px]' : ''}>
                          <strong>
                            Actions taken / Proposed on toolings of prior to modification (By CFT &amp;
                            Planning):
                          </strong>{' '}
                          {f.actionsOnToolings}
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                        <div className={isBlankTemplate ? 'min-h-[26px]' : ''}>
                          <strong>Any other Remarks :</strong> {f.otherRemarks}
                        </div>
                      </td>
                    </tr>
                    <tr className="bg-white">
                      <td colSpan={4} className="bg-white align-middle">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-4">
                            <strong>Informed to</strong>
                            <span className="inline-flex items-center gap-1">
                              Customer <Box checked={!isBlankTemplate && f.informedTo.customer} />
                            </span>
                            <span className="inline-flex items-center gap-1">
                              Marketing <Box checked={!isBlankTemplate && f.informedTo.marketing} />
                            </span>
                            <span className="inline-flex items-center gap-1">
                              Planning <Box checked={!isBlankTemplate && f.informedTo.planning} />
                            </span>
                            <span className="inline-flex items-center gap-1">
                              Production <Box checked={!isBlankTemplate && f.informedTo.production} />
                            </span>
                            <span className="inline-flex items-center gap-1">
                              QA <Box checked={!isBlankTemplate && f.informedTo.qa} />
                            </span>
                            <span className="inline-flex items-center gap-1">
                              QC <Box checked={!isBlankTemplate && f.informedTo.qc} />
                            </span>
                          </div>
                          <span className="text-[9.5px] font-bold">CFT &amp; PLANNING</span>
                        </div>
                      </td>
                    </tr>
                    <tr className="bg-white">
                      <td className="font-bold bg-white align-middle">
                        <div>PREPARED AND SIGNED BY</div>
                        <div className="mt-1">CFT CORE TEAM :</div>
                        <div className="mt-1">
                          ON ( DATE ) : {isBlankTemplate ? '' : f.actualImplementationDate}
                        </div>
                      </td>
                      {coreSignOffs.map((s, idx) => (
                        <td key={idx} className="bg-white align-middle break-words">
                          <div>
                            <strong>SIGN :</strong> {s.sign}
                          </div>
                          <div className="mt-1">
                            <strong>NAME :</strong> {s.name}
                          </div>
                          <div className="mt-1">
                            <strong>TITLE :</strong> {s.title}
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <OfficialDocFooter
              line1="QF / 07 / MRO - 03"
              line2="01.12.2003"
              rightText={`Page No :- ${pageNumStr} of ${totalPagesStr}`}
              indentClass="ml-4"
            />
          </div>
        );
      })}
    </>
  );
}

export function PrintForm6PTR({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  const f = record.form6;
  const coreTeamRows =
    f.coreTeamApprovals && f.coreTeamApprovals.length > 0
      ? f.coreTeamApprovals
      : (
          ['Production', 'Quality', 'Tooling & Fixtures', 'Marketing', 'Maintenance'] as const
        ).map((department) => ({
          department,
          ptr1Status: '' as const,
          ptr1Comment: '',
          ptr1Sign: '',
          ptr2Status: '' as const,
          ptr2Comment: '',
          ptr2Sign: '',
          ptr3Status: '' as const,
          ptr3Comment: '',
          ptr3Sign: '',
        }));

  const ptrChars =
    (f.reason?.length || 0) +
    (f.ptr1?.actionPlanComments?.length || 0) +
    (f.ptr2?.actionPlanComments?.length || 0) +
    (f.ptr3?.actionPlanComments?.length || 0) +
    (f.cftComments?.length || 0) +
    coreTeamRows.reduce(
      (sum, r) =>
        sum +
        (r.ptr1Comment?.length || 0) +
        (r.ptr2Comment?.length || 0) +
        (r.ptr3Comment?.length || 0),
      0,
    );
  const ptrTableDensity = ptrChars > 900 ? 'official-table-dense' : 'official-table-compact';

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 9 Header: Pure white, Logo left, PTR INITIATION FORM centered, Date & Page No. right */}
        <OfficialHeader
          title="PTR INITIATION FORM"
          leftWidth="29%"
          rightWidth="25%"
          rightBlock={
            <div className="space-y-1.5">
              <div className="grid grid-cols-12 gap-1">
                <strong className="col-span-5">Date</strong>
                <span className="col-span-7">: {f.date}</span>
              </div>
              <div className="grid grid-cols-12 gap-1">
                <strong className="col-span-5">Page No.</strong>
                <span className="col-span-7">: 1 of 1</span>
              </div>
            </div>
          }
        />

        <table className={`official-paper-table ${ptrTableDensity} table-fixed`}>
          <colgroup>
            <col style={{ width: '25%' }} />
            <col style={{ width: '43%' }} />
            <col style={{ width: '32%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td className="bg-white align-middle break-words">
                <strong>FROM :</strong> {f.from}
              </td>
              <td className="bg-white align-middle break-words">
                <strong>DEPARTMENT :</strong> {f.department}
              </td>
              <td className="bg-white align-middle break-words">
                <strong>TO :</strong> {f.to || 'CFT'}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold bg-white align-middle">
                DETAILS OF REQUEST
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Customer</td>
              <td colSpan={2} className="bg-white align-middle break-words">
                : {f.customer}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Part Name / number</td>
              <td className="bg-white align-middle break-words">: {f.partNameNumber}</td>
              <td className="bg-white align-middle break-words">
                <strong>Rev. Number</strong> : {f.revNumber}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Reason</td>
              <td colSpan={2} className="bg-white align-middle break-words">
                : {f.reason}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Date</td>
              <td className="bg-white align-middle">: {f.requestDate}</td>
              <td className="bg-white align-middle break-words">
                <strong>Signature</strong> : {f.requestSignature}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold bg-white align-middle">
                FOR USE OF CFT
              </td>
            </tr>
          </tbody>
        </table>

        {/* PTR 1 / 2 / 3 Table — pure white matching PDF Page 9 */}
        <table className={`official-paper-table ${ptrTableDensity} table-fixed`}>
          <colgroup>
            <col style={{ width: '7%' }} />
            <col style={{ width: '45%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
          </colgroup>
          <thead>
            <tr className="text-center bg-white">
              <th className="align-middle">S.No</th>
              <th className="align-middle">Description</th>
              <th className="align-middle">PTR 1</th>
              <th className="align-middle">PTR 2</th>
              <th className="align-middle">PTR 3</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="text-center bg-white align-middle">1</td>
              <td className="bg-white align-middle">If required</td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes' : f.ptr1.required}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr2.required}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr3.required}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white align-middle">2</td>
              <td className="bg-white align-middle">Date of Production run (If required)</td>
              <td className="text-center bg-white align-middle">{f.ptr1.productionRunDate}</td>
              <td className="text-center bg-white align-middle">{f.ptr2.productionRunDate}</td>
              <td className="text-center bg-white align-middle">{f.ptr3.productionRunDate}</td>
            </tr>
            <tr>
              <td className="text-center bg-white align-middle">3</td>
              <td className="bg-white align-middle">
                Quantity Produced / unless otherwise customer specified qty
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? '5 Nos /' : f.ptr1.quantityProduced}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? '25 Nos /' : f.ptr2.quantityProduced}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? '50 Nos /' : f.ptr3.quantityProduced}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white align-middle">4</td>
              <td className="bg-white align-middle">
                Meet the drawing requirement / customer specific requirement
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr1.meetsDrawingReq}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr2.meetsDrawingReq}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr3.meetsDrawingReq}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white align-middle">5</td>
              <td className="bg-white align-middle">Sample submission required to Customer</td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr1.sampleSubmissionReq}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr2.sampleSubmissionReq}
              </td>
              <td className="text-center bg-white align-middle">
                {isBlankTemplate ? 'Yes / No' : f.ptr3.sampleSubmissionReq}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white align-middle">6</td>
              <td className="bg-white align-middle">If required, sample submitted Date</td>
              <td className="text-center bg-white align-middle">{f.ptr1.sampleSubmittedDate}</td>
              <td className="text-center bg-white align-middle">{f.ptr2.sampleSubmittedDate}</td>
              <td className="text-center bg-white align-middle">{f.ptr3.sampleSubmittedDate}</td>
            </tr>
            <tr>
              <td className="text-center bg-white align-middle">7</td>
              <td className="bg-white align-middle">Status of the samples submitted</td>
              <td className="text-center font-semibold bg-white align-middle">
                {isBlankTemplate ? 'OK / Not OK' : f.ptr1.sampleStatus}
              </td>
              <td className="text-center font-semibold bg-white align-middle">
                {isBlankTemplate ? 'OK / Not OK' : f.ptr2.sampleStatus}
              </td>
              <td className="text-center font-semibold bg-white align-middle">
                {isBlankTemplate ? 'OK / Not OK' : f.ptr3.sampleStatus}
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                <div className={isBlankTemplate ? 'min-h-[28px]' : ''}>
                  <span className="font-semibold underline">
                    Comments (If any) / Action plan (if PTR1 not met the Drawing requirement and
                    other customer specific requirement):
                  </span>{' '}
                  {f.ptr1.actionPlanComments}
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                <div className={isBlankTemplate ? 'min-h-[28px]' : ''}>
                  <span className="font-semibold underline">
                    Comments (If any) / Action plan (if PTR2 not met the Drawing requirement and
                    other customer specific requirement):
                  </span>{' '}
                  {f.ptr2.actionPlanComments}
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                <div className={isBlankTemplate ? 'min-h-[28px]' : ''}>
                  <span className="font-semibold underline">
                    Comments (If any) / Action plan (if PTR3 not met the Drawing requirement and
                    other customer specific requirement):
                  </span>{' '}
                  {f.ptr3.actionPlanComments}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="flex-1 bg-white min-h-0" />

        <table className={`official-paper-table ${ptrTableDensity} official-table-footer-separated table-fixed`}>
          <colgroup>
            <col style={{ width: '26%' }} />
            <col style={{ width: '26%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
          </colgroup>
          <thead>
            <tr className="text-center bg-white">
              <th colSpan={2} className="align-middle">
                Approved By Core Team
              </th>
              <th className="align-middle">PTR 1</th>
              <th className="align-middle">PTR 2</th>
              <th className="align-middle">PTR 3</th>
            </tr>
          </thead>
          <tbody>
            {coreTeamRows.map((row) => (
              <React.Fragment key={row.department}>
                <tr>
                  <td rowSpan={2} className="font-semibold text-center align-middle bg-white">
                    {row.department}
                  </td>
                  <td className="bg-white align-middle">Comments / Status</td>
                  <td className="text-center bg-white align-middle whitespace-pre-wrap break-words">
                    {isBlankTemplate
                      ? 'OK / Not OK'
                      : [row.ptr1Status, row.ptr1Comment].filter(Boolean).join(' — ')}
                  </td>
                  <td className="text-center bg-white align-middle whitespace-pre-wrap break-words">
                    {isBlankTemplate
                      ? 'OK / Not OK'
                      : [row.ptr2Status, row.ptr2Comment].filter(Boolean).join(' — ')}
                  </td>
                  <td className="text-center bg-white align-middle whitespace-pre-wrap break-words">
                    {isBlankTemplate
                      ? 'OK / Not OK'
                      : [row.ptr3Status, row.ptr3Comment].filter(Boolean).join(' — ')}
                  </td>
                </tr>
                <tr>
                  <td className="bg-white align-middle">Signature</td>
                  <td className="text-center bg-white align-middle break-words">{row.ptr1Sign}</td>
                  <td className="text-center bg-white align-middle break-words">{row.ptr2Sign}</td>
                  <td className="text-center bg-white align-middle break-words">{row.ptr3Sign}</td>
                </tr>
              </React.Fragment>
            ))}
            <tr>
              <td colSpan={5} className="bg-white align-top whitespace-pre-wrap break-words py-1.5">
                <div className={isBlankTemplate ? 'min-h-[36px]' : ''}>
                  <span className="font-bold underline">CFT Comments:</span> {f.cftComments}
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="bg-white py-2 align-middle">
                <div className="grid grid-cols-3 gap-3 font-bold text-[10px]">
                  <div className="break-words">Break point date : {f.breakPointDate}</div>
                  <div className="break-words">Invoice Details : {f.invoiceDetails}</div>
                  <div className="break-words">
                    Identification on Part/Box/Trolley : {f.identificationOnPartBoxTrolley}
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <OfficialDocFooter
        line1="QF /07/ MRO - 16"
        line2="14.08.2017"
        indentClass="ml-4"
      />
    </div>
  );
}

export function PrintForm7PPAP({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  const f = record.form7;
  const signOffCols =
    f.coreTeamSignOffs && f.coreTeamSignOffs.length >= 3
      ? f.coreTeamSignOffs.slice(0, 3)
      : [
          { sign: '', name: '', date: '' },
          { sign: '', name: '', date: '' },
          { sign: '', name: '', date: '' },
        ];

  const ppapChars =
    (f.reason?.length || 0) +
    (f.processFlowDeviationNature?.length || 0) +
    (f.controlPlanDeviationNature?.length || 0) +
    (f.productDispatchAuthBy?.length || 0);
  const ppapTableDensity = ppapChars > 500 ? ' official-table-compact' : '';

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 10 Header: Pure white, Logo left, 2-line title centered, Date / Page No. right */}
        <OfficialHeader
          title={
            <>
              PPAP INITIATION FORM
              <br />
              CUM PRODUCTION REPORT
            </>
          }
          leftWidth="29%"
          rightWidth="25%"
          rightBlock={
            <div className="space-y-1.5">
              <div className="grid grid-cols-12 gap-1">
                <strong className="col-span-5">Date</strong>
                <span className="col-span-7">: {f.date}</span>
              </div>
              <div className="grid grid-cols-12 gap-1">
                <strong className="col-span-5">Page No.</strong>
                <span className="col-span-7">: 1 of 1</span>
              </div>
            </div>
          }
        />

        <table className={`official-paper-table${ppapTableDensity} table-fixed`}>
          <colgroup>
            <col style={{ width: '24%' }} />
            <col style={{ width: '40%' }} />
            <col style={{ width: '36%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td colSpan={2} className="bg-white align-middle break-words">
                <div>
                  <strong>FROM :</strong> {f.from}
                </div>
                <div className="mt-1.5">
                  <strong>DEPARTMENT :</strong> {f.department}
                </div>
              </td>
              <td className="align-middle bg-white break-words">
                <strong>TO :</strong> {f.to || 'CFT'}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold py-1.5 bg-white align-middle">
                DETAILS OF REQUEST
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Customer</td>
              <td colSpan={2} className="bg-white align-middle break-words">
                {f.customer}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Part Name / number</td>
              <td colSpan={2} className="bg-white align-middle break-words">
                {f.partNameNumber}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Rev. Number</td>
              <td colSpan={2} className="bg-white align-middle break-words">
                {f.revNumber}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Reason</td>
              <td colSpan={2} className="bg-white align-middle whitespace-pre-wrap break-words">
                {f.reason}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white align-middle">Date</td>
              <td className="bg-white align-middle">{f.requestDate}</td>
              <td className="bg-white align-middle break-words">
                <strong>Signature :</strong> {f.requestSignature}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold py-1.5 bg-white align-middle">
                FOR USE OF CFT
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                1) &nbsp;Date of first production run :
              </td>
              <td className="bg-white align-middle">{f.firstProductionRunDate}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                2) &nbsp;Quantity Produced (as per customer requirement or 300 Nos or 1 Day Production qty) :
              </td>
              <td className="bg-white align-middle break-words">{f.quantityProduced}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                3) &nbsp;Cycle time / Production Rate :
              </td>
              <td className="bg-white align-middle break-words">{f.cycleTimeProductionRate}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle break-words">
                4) &nbsp;Process Flow Diagram Number : {f.pfdNumber}
              </td>
              <td className="bg-white align-middle">
                <div className="flex justify-between gap-2">
                  <span>Rev No : {f.pfdRevNo}</span>
                  <span>Date : {f.pfdDate}</span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle break-words">
                5) &nbsp;Control Plan Number : {f.controlPlanNumber}
              </td>
              <td className="bg-white align-middle">
                <div className="flex justify-between gap-2">
                  <span>Rev No : {f.controlPlanRevNo}</span>
                  <span>Date : {f.controlPlanDate}</span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                6) &nbsp;Any Deviations to process flow routing :
              </td>
              <td className="bg-white align-middle">
                <div className="flex items-center gap-6">
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.deviationsToProcessFlow === 'Yes'} /> Yes
                  </span>
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.deviationsToProcessFlow === 'No'} /> No
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                7) &nbsp;If yes - Nature of Deviation :
              </td>
              <td className="bg-white align-middle whitespace-pre-wrap break-words">
                {f.processFlowDeviationNature}
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                8) &nbsp;Any Deviations to Control Plan :
              </td>
              <td className="bg-white align-middle">
                <div className="flex items-center gap-6">
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.deviationsToControlPlan === 'Yes'} /> Yes
                  </span>
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.deviationsToControlPlan === 'No'} /> No
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                9) &nbsp;If yes - Nature of Deviation :
              </td>
              <td className="bg-white align-middle whitespace-pre-wrap break-words">
                {f.controlPlanDeviationNature}
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                10) PSW internal approval on :
              </td>
              <td className="bg-white align-middle">{f.pswInternalApprovalDate}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                11) Submission Required :
              </td>
              <td className="bg-white align-middle">
                <div className="flex items-center gap-6">
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.submissionRequired === 'Yes'} /> Yes
                  </span>
                  <span className="inline-flex items-center">
                    <Box checked={!isBlankTemplate && f.submissionRequired === 'No'} /> No
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                12) If required, status of submission :
              </td>
              <td className="bg-white align-middle">
                {isBlankTemplate ? (
                  <div className="flex items-center gap-4 text-[10px]">
                    <span className="border border-black px-2 py-0.5 bg-white">Yes / No</span>
                    <span className="border border-black px-2 py-0.5 bg-white">Rejected</span>
                  </div>
                ) : (
                  f.submissionStatus
                )}
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white align-middle">
                13) Product Dispatch Authorisation By :
              </td>
              <td className="bg-white align-middle whitespace-pre-wrap break-words">
                {f.productDispatchAuthBy}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="flex-1 bg-white min-h-0" />

        {/* Approved By Core Team — PURE WHITE 4-column box anchored at bottom of A4 sheet */}
        <table className={`official-paper-table${ppapTableDensity} official-table-footer-separated table-fixed`}>
          <colgroup>
            <col style={{ width: '19%' }} />
            <col style={{ width: '27%' }} />
            <col style={{ width: '27%' }} />
            <col style={{ width: '27%' }} />
          </colgroup>
          <tbody>
            <tr className="bg-white">
              <td className="font-semibold text-center align-middle bg-white py-2">
                <div className="flex flex-col justify-center min-h-[82px]">
                  Approved By
                  <br />
                  Core Team
                </div>
              </td>
              {signOffCols.map((s, idx) => (
                <td key={idx} className="bg-white align-middle break-words py-2">
                  <div className="flex flex-col justify-center min-h-[82px]">
                    <div className="py-0.5">Sign : {s.sign}</div>
                    <div className="py-0.5">Name : {s.name}</div>
                    <div className="py-0.5">Date : {s.date}</div>
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <OfficialDocFooter
        line1="QF /07/ MRO - 05"
        line2="20.08.2016"
        indentClass="ml-4"
      />
    </div>
  );
}

export type PrintFormSelection = FormIdentifier | 'complete';

export function PrintCompleteChangeProcessReport({
  record,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  isBlankTemplate?: boolean;
}) {
  return (
    <>
      <PrintForm1PCRF record={record} isBlankTemplate={isBlankTemplate} />
      <PrintForm2Feasibility record={record} isBlankTemplate={isBlankTemplate} />
      <PrintForm3RiskAnalysis record={record} isBlankTemplate={isBlankTemplate} />
      <PrintForm5Checklist record={record} isBlankTemplate={isBlankTemplate} />
      <PrintForm4TimingPlan record={record} isBlankTemplate={isBlankTemplate} />
      <PrintForm6PTR record={record} isBlankTemplate={isBlankTemplate} />
      <PrintForm7PPAP record={record} isBlankTemplate={isBlankTemplate} />
    </>
  );
}

export function OfficialFormRenderer({
  record,
  formKey,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  formKey: PrintFormSelection;
  isBlankTemplate?: boolean;
}) {
  const content = (() => {
    switch (formKey) {
      case 'complete':
        return <PrintCompleteChangeProcessReport record={record} isBlankTemplate={isBlankTemplate} />;
      case 'form1':
        return <PrintForm1PCRF record={record} isBlankTemplate={isBlankTemplate} />;
      case 'form2':
        return <PrintForm2Feasibility record={record} isBlankTemplate={isBlankTemplate} />;
      case 'form3':
        return <PrintForm3RiskAnalysis record={record} isBlankTemplate={isBlankTemplate} />;
      case 'form4':
        return <PrintForm4TimingPlan record={record} isBlankTemplate={isBlankTemplate} />;
      case 'form5':
        return <PrintForm5Checklist record={record} isBlankTemplate={isBlankTemplate} />;
      case 'form6':
        return <PrintForm6PTR record={record} isBlankTemplate={isBlankTemplate} />;
      case 'form7':
        return <PrintForm7PPAP record={record} isBlankTemplate={isBlankTemplate} />;
      default:
        return null;
    }
  })();

  return <div className="official-sheets-stack">{content}</div>;
}
