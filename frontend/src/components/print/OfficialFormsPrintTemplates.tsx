import React from 'react';
import type { ChangeRequestRecord, FormIdentifier } from '../../types/pcms';

function Box({ checked }: { checked: boolean }) {
  return (
    <span className="inline-flex items-center justify-center w-3.5 h-3.5 border border-black bg-white text-[10px] font-bold leading-none mr-1 align-middle">
      {checked ? '✓' : ''}
    </span>
  );
}

function OfficialHeader({
  title,
  rightBlock,
  shortBrand = false,
  leftWidth = 'w-[27%]',
  rightWidth = 'w-[24%]',
}: {
  title: React.ReactNode;
  rightBlock?: React.ReactNode;
  shortBrand?: boolean;
  leftWidth?: string;
  rightWidth?: string;
}) {
  return (
    <table className="official-paper-table">
      <tbody>
        <tr>
          <td className={`${leftWidth} align-middle bg-white`}>
            <div className="flex items-center gap-2">
              <img
                src="/assets/aistudio/SakthiLogo_37b22494.png"
                alt="Sakthi Auto"
                className="h-8 w-auto object-contain shrink-0"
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
          <td className="text-center align-middle bg-white">
            <div className="text-[14px] font-bold tracking-wide uppercase leading-snug">
              {title}
            </div>
          </td>
          {rightBlock && (
            <td className={`${rightWidth} align-middle text-[10px] bg-white`}>
              {rightBlock}
            </td>
          )}
        </tr>
      </tbody>
    </table>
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

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 1 Header: Logo left, Title centered, pure white */}
        <OfficialHeader title="PROCESS CHANGE REQUISITION FORM" leftWidth="w-[26%]" />

        <table className="official-paper-table">
          <tbody>
            <tr>
              <td className="w-[15%] font-bold">REQUISITION BY :</td>
              <td className="w-[19%]">{f.requisitionBy}</td>
              <td className="w-[20%] font-bold">REQUISITIONER SIGN :</td>
              <td className="w-[16%]">{f.requisitionerSign}</td>
              <td className="w-[12%] font-bold">PCRF NO. :</td>
              <td className="w-[18%] font-mono font-bold">{f.pcrfNo}</td>
            </tr>
            <tr>
              <td className="font-bold">DEPARTMENT :</td>
              <td>{f.department}</td>
              <td className="font-bold">REQUISITIONER HOD SIGN :</td>
              <td>{f.requisitionerHodSign}</td>
              <td className="font-bold">DATE :</td>
              <td>{f.date}</td>
            </tr>
            <tr>
              <td className="font-bold">CUSTOMER :</td>
              <td>{f.customer}</td>
              <td className="font-bold">PART NAME :</td>
              <td>{f.partName}</td>
              <td className="font-bold">PART NO. :</td>
              <td className="font-mono">{f.partNo}</td>
            </tr>
            <tr>
              <td className="font-bold">CLASSIFICATION</td>
              <td colSpan={5}>
                <div className="grid grid-cols-4 gap-2 px-2">
                  {(['Man', 'Machine', 'Material', 'Method'] as const).map((c) => (
                    <span key={c} className="font-semibold uppercase text-center">
                      <Box checked={!isBlankTemplate && f.classifications.includes(c)} /> {c}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
            <tr className="official-shade-bar">
              <td colSpan={6} className="text-center font-bold uppercase">
                DETAILS OF CHANGE REQUIRED
              </td>
            </tr>
          </tbody>
        </table>

        <table className="official-paper-table">
          <thead>
            <tr className="official-shade-bar">
              <th className="w-[26%] text-center uppercase">PARTICULARS</th>
              <th className="w-[31%] text-center uppercase">CURRENT STATUS</th>
              <th className="w-[27%] text-center uppercase">CHANGE REQUIRED</th>
              <th className="w-[16%] text-center uppercase">FACILITY</th>
            </tr>
          </thead>
          <tbody>
            {f.particularsRows.map((row, idx) => (
              <tr key={row.id} className="h-28">
                <td>
                  {row.particulars === 'Any Other' && row.customParticular
                    ? `Any Other: ${row.customParticular}`
                    : row.particulars}
                </td>
                <td>{row.currentStatus}</td>
                <td>{row.changeRequired}</td>
                {idx === 0 && (
                  <td rowSpan={f.particularsRows.length} className="align-middle">
                    <div className="flex flex-col justify-center gap-1.5 text-[10px] font-bold leading-tight">
                      <div>
                        <Box checked={!isBlankTemplate && f.facilityScope === 'Foundry'} /> Foundry
                      </div>
                      <div>
                        <Box checked={!isBlankTemplate && f.facilityScope === 'Machine Shop'} /> Machine Shop
                      </div>
                      <div>
                        <Box
                          checked={
                            !isBlankTemplate && f.facilityScope === 'Foundry & Machine Shop'
                          }
                        />{' '}
                        Foundry &amp; Machine Shop
                      </div>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            <tr className="official-shade-bar">
              <td colSpan={4} className="text-center font-bold uppercase">
                REASON FOR CHANGE REQUIRED
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="h-32">
                <div className="mb-1.5 flex flex-wrap items-center gap-5 text-[10px] font-semibold">
                  <span>
                    <Box checked={!isBlankTemplate && f.changeType === 'Product'} /> Product
                  </span>
                  <span>
                    <Box checked={!isBlankTemplate && f.changeType === 'Process'} /> Process
                  </span>
                  <span>
                    <Box checked={!isBlankTemplate && f.changeType === 'Process & Product'} /> Process &amp; Product
                  </span>
                </div>
                <div>{f.reasonForChange}</div>
              </td>
            </tr>
          </tbody>
        </table>

        <table className="official-paper-table">
          <thead>
            <tr className="official-shade-bar">
              {showBoth ? (
                <>
                  <th className="w-1/2 text-center uppercase" colSpan={2}>
                    CFT COMMENTS - FOUNDRY
                  </th>
                  <th className="w-1/2 text-center uppercase" colSpan={2}>
                    CFT COMMENTS - MACHINE SHOP
                  </th>
                </>
              ) : showFoundryOnly ? (
                <th className="w-full text-center uppercase" colSpan={4}>
                  CFT COMMENTS - FOUNDRY
                </th>
              ) : (
                <th className="w-full text-center uppercase" colSpan={4}>
                  CFT COMMENTS - MACHINE SHOP
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {showBoth ? (
              <>
                <tr>
                  <td colSpan={2} className="h-36">
                    <div className="font-semibold text-[10px] mb-1">
                      Feasibility: {isBlankTemplate ? '' : f.cftFoundryFeasibility}
                    </div>
                    <div>{f.cftCommentsFoundry}</div>
                  </td>
                  <td colSpan={2} className="h-36">
                    <div className="font-semibold text-[10px] mb-1">
                      Feasibility: {isBlankTemplate ? '' : f.cftMachineShopFeasibility}
                    </div>
                    <div>{f.cftCommentsMachineShop}</div>
                  </td>
                </tr>
                <tr>
                  <td className="w-[34%] font-bold">
                    CFT Leader Signature : {f.cftLeaderFoundrySign}
                  </td>
                  <td className="w-[16%] font-bold">Date : {f.cftLeaderFoundryDate}</td>
                  <td className="w-[34%] font-bold">
                    CFT Leader Signature : {f.cftLeaderMachineShopSign}
                  </td>
                  <td className="w-[16%] font-bold">Date : {f.cftLeaderMachineShopDate}</td>
                </tr>
              </>
            ) : showFoundryOnly ? (
              <>
                <tr>
                  <td colSpan={4} className="h-36">
                    <div className="font-semibold text-[10px] mb-1">
                      Feasibility: {f.cftFoundryFeasibility}
                    </div>
                    <div>{f.cftCommentsFoundry}</div>
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} className="w-[74%] font-bold">
                    CFT Leader Signature : {f.cftLeaderFoundrySign}
                  </td>
                  <td colSpan={1} className="w-[26%] font-bold">
                    Date : {f.cftLeaderFoundryDate}
                  </td>
                </tr>
              </>
            ) : (
              <>
                <tr>
                  <td colSpan={4} className="h-36">
                    <div className="font-semibold text-[10px] mb-1">
                      Feasibility: {f.cftMachineShopFeasibility}
                    </div>
                    <div>{f.cftCommentsMachineShop}</div>
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} className="w-[74%] font-bold">
                    CFT Leader Signature : {f.cftLeaderMachineShopSign}
                  </td>
                  <td colSpan={1} className="w-[26%] font-bold">
                    Date : {f.cftLeaderMachineShopDate}
                  </td>
                </tr>
              </>
            )}

            <tr className="official-shade-bar">
              <td colSpan={4} className="text-center font-bold uppercase">
                INTERNAL APPROVAL
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="p-0! align-top">
                <div className="border-b border-black px-2 py-2 flex items-center gap-10">
                  <span>
                    <Box checked={!isBlankTemplate && f.internalApprovalStatus === 'Approved'} /> Approved
                  </span>
                  <span>
                    <Box checked={!isBlankTemplate && f.internalApprovalStatus === 'Rejected'} /> Rejected
                  </span>
                </div>
                <div className="px-2 py-2">
                  <Box checked={!isBlankTemplate && f.internalApprovalStatus === 'Others'} /> If others, specify:{' '}
                  {f.internalApprovalOtherText}
                </div>
              </td>
              <td className="p-0! align-top">
                <div className="border-b border-black px-1.5 py-1.5 text-center font-bold">
                  Approving Authority
                </div>
                <div className="px-1.5 py-1.5 text-center text-[10px] min-h-[34px]">
                  <div className="font-bold">Signature</div>
                  {!isBlankTemplate && (
                    <>
                      {f.approvingAuthority ? <div className="mt-0.5">{f.approvingAuthority}</div> : null}
                      {f.approvingAuthoritySign ? (
                        <div className="mt-0.5 font-semibold">{f.approvingAuthoritySign}</div>
                      ) : null}
                    </>
                  )}
                </div>
              </td>
              <td className="p-0! align-top">
                <div className="border-b border-black px-1.5 py-1.5 text-center font-bold">
                  PLANT HEAD
                </div>
                <div className="px-1.5 py-1.5 text-center text-[10px] font-semibold min-h-[34px]">
                  {isBlankTemplate ? '' : f.plantHeadApproval}
                  {!isBlankTemplate && f.plantHeadSign ? (
                    <div className="mt-0.5 font-normal">{f.plantHeadSign}</div>
                  ) : null}
                </div>
              </td>
            </tr>
            <tr className="official-shade-bar">
              <td colSpan={4} className="text-center font-bold uppercase">
                CUSTOMER COMMUNICATION DETAIL
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="h-28 bg-white">
                <div>{f.customerCommunicationDetail}</div>
                {!isBlankTemplate && (
                  <div className="mt-2 text-[10px] font-semibold flex justify-between">
                    <span>
                      Change Reflection in SOP:{' '}
                      {f.changeReflectionInSOP ? `Yes (${f.sopDocumentRef})` : 'No'}
                    </span>
                    <span>Forwarded To: {f.forwardedTo}</span>
                  </div>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-1.5 text-[10px] font-bold">
        QF/07/MRO-15, Rev.No: 03 dt 04.10.2021
      </div>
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

  const sigSlots =
    f.cftSignatures && f.cftSignatures.length >= 6
      ? f.cftSignatures
      : [1, 2, 3, 4, 5, 6].map((slot) => ({
          slot,
          name: '',
          role: '',
          signed: false,
          date: '',
        }));

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 2 Header: Top Row Logo + SL. No / Date; Second Row Centered Title, pure white */}
        <table className="official-paper-table">
          <tbody>
            <tr>
              <td className="w-[64%] align-middle bg-white">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/aistudio/SakthiLogo_37b22494.png"
                    alt="Sakthi Auto"
                    className="h-8 w-auto object-contain shrink-0"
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
              <td className="w-[36%] align-middle text-[10px] bg-white">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <strong>SL. No</strong>
                    <div className="text-[9px]">(of Change Request)</div>
                  </div>
                  <div className="flex-1 text-left">
                    : <span className="font-mono">{isBlankTemplate ? '' : f.slNo}</span>
                  </div>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <strong className="w-[92px]">Date</strong>
                  <span>: {isBlankTemplate ? '' : f.date}</span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="text-center py-2 bg-white">
                <div className="text-[15px] font-bold tracking-wide uppercase">
                  FEASIBILITY REPORT FOR CHANGE REQUEST
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <table className="official-paper-table">
          <tbody>
            <tr>
              <td colSpan={2}>
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7">
                    <strong>FROM :</strong> {f.from}
                  </div>
                  <div className="col-span-5">
                    <strong>TO :</strong> {f.to}
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2}>
                <strong>Part Name :-</strong> {f.partName}
              </td>
            </tr>
            <tr>
              <td colSpan={2}>
                <strong>Part No :-</strong> <span className="font-mono">{f.partNo}</span>
              </td>
            </tr>
            <tr>
              <td colSpan={2}>
                <strong>Customer :-</strong> {f.customer}
              </td>
            </tr>
            <tr>
              <td colSpan={2}>
                <div className="font-bold leading-tight">CATEGORY OF CHANGE</div>
                <div className="text-[10px] leading-tight">
                  (as per the change request){f.categoryOfChange ? ` : ${f.categoryOfChange}` : ''}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <table className="official-paper-table">
          <thead>
            <tr className="text-center bg-white">
              <th className="w-[26%]"></th>
              <th className="w-[54%] uppercase">REQUIREMENTS OF THE CHANGE</th>
              <th className="w-[20%] uppercase">
                FEASIBLE /
                <br />
                NOT FEASIBLE
              </th>
            </tr>
          </thead>
          <tbody>
            {sections.map((sec) => {
              const actual = f.requirements.filter((r) => r.section === sec.name);
              const totalRows = Math.max(actual.length, sec.minRows);
              return (
                <React.Fragment key={sec.name}>
                  {Array.from({ length: totalRows }).map((_, idx) => {
                    const item = actual[idx];
                    return (
                      <tr key={`${sec.name}-${idx}`} className="h-5">
                        {idx === 0 && (
                          <td rowSpan={totalRows} className="font-semibold align-middle text-center">
                            {sec.name}
                          </td>
                        )}
                        <td>{item ? item.description : ''}</td>
                        <td className="text-center font-semibold">
                          {isBlankTemplate || !item || item.decision === 'Pending'
                            ? ''
                            : item.decision}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
            <tr>
              <td colSpan={3} className="h-24 bg-white">
                <div className="font-semibold leading-snug">
                  Additional Manufacturing or Inspection
                  <br />
                  or other Resource requirement at
                  <br />
                  Foundry / Machine Shop
                </div>
                {f.additionalResourceRequirement ? (
                  <div className="mt-1.5">{f.additionalResourceRequirement}</div>
                ) : null}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="py-2 bg-white">
                <div className="flex items-start justify-between gap-4">
                  <div className="font-bold">CONCLUSION :</div>
                  <div className="w-[28%] space-y-1.5 font-semibold">
                    <div>
                      <Box checked={!isBlankTemplate && f.conclusion === 'FEASIBLE'} /> FEASIBLE
                    </div>
                    <div>
                      <Box checked={!isBlankTemplate && f.conclusion === 'NOT FEASIBLE'} /> NOT FEASIBLE
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <table className="official-paper-table">
          <tbody>
            <tr>
              <td className="w-[25%] font-bold align-top text-center">
                CFT MEMBERS SIGN /
                <br />
                DATE
              </td>
              <td className="w-[75%] bg-white">
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 py-0.5">
                  <div>
                    {sigSlots.slice(0, 3).map((s) => (
                      <div key={s.slot} className="py-0.5">
                        {s.slot}. {s.name} {s.signed && s.date ? `(${s.date})` : ''}
                      </div>
                    ))}
                  </div>
                  <div>
                    {sigSlots.slice(3, 6).map((s) => (
                      <div key={s.slot} className="py-0.5">
                        {s.slot}. {s.name} {s.signed && s.date ? `(${s.date})` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="h-20 bg-white">
                <div className="grid grid-cols-12 gap-4 h-full">
                  <div className="col-span-7">
                    <strong>COMMENTS :-</strong>
                    <div className="mt-1">{f.comments}</div>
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
      <div className="mt-1.5 inline-block text-center text-[10px] font-bold leading-tight">
        <div className="border-b border-black pb-0.5">QF / 07 / MRO - 02</div>
        <div className="pt-0.5">10 / 06 / 2015</div>
      </div>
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

  // Group consecutive rows by category so CATEGORY column uses rowSpan just like PDF page 3
  const groupedMeta = f.riskRows.map((row, idx) => {
    const isFirstInGroup = idx === 0 || f.riskRows[idx - 1].category !== row.category;
    let span = 0;
    if (isFirstInGroup) {
      for (let i = idx; i < f.riskRows.length && f.riskRows[i].category === row.category; i++) {
        span++;
      }
    }
    return { row, isFirstInGroup, span };
  });

  const sigSlots =
    f.cftSignatures && f.cftSignatures.length >= 6
      ? f.cftSignatures
      : [1, 2, 3, 4, 5, 6].map((slot) => ({
          slot,
          name: '',
          signed: false,
          date: '',
        }));

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 3 Header: Pure white, Logo left, centered bold RISK ANALYSIS CHECK SHEET */}
        <OfficialHeader title="RISK ANALYSIS CHECK SHEET" leftWidth="w-[27%]" />

        <table className="official-paper-table">
          <tbody>
            <tr>
              <td className="w-[54%]">
                <strong>PART NAME :</strong> {f.partName}
              </td>
              <td className="w-[46%]">
                <strong>CUSTOMER :</strong> {f.customer}
              </td>
            </tr>
            <tr>
              <td>
                <strong>PART NO. :</strong> <span className="font-mono">{f.partNo}</span>
              </td>
              <td>
                <strong>DATE :</strong> {f.date}
              </td>
            </tr>
          </tbody>
        </table>

        <table className="official-paper-table">
          <thead>
            <tr className="text-center bg-white">
              <th rowSpan={2} className="w-[11%] align-middle">
                CATEGORY
              </th>
              <th rowSpan={2} className="w-[18%] align-middle">
                RISK POINTS
              </th>
              <th rowSpan={2} className="w-[14%] align-middle">
                CONTROL
                <br />
                METHOD
              </th>
              <th colSpan={4} className="w-[22%]">
                RISK
              </th>
              <th className="w-[14%]">EFFECT ON</th>
              <th rowSpan={2} className="w-[21%] align-middle">
                ACTIONS
              </th>
            </tr>
            <tr className="text-center bg-white">
              <th className="w-[5.5%] text-[9px]">HIGH</th>
              <th className="w-[5.5%] text-[9px]">LOW</th>
              <th className="w-[6%] text-[9px]">MEDIUM</th>
              <th className="w-[5%] text-[9px]">NA</th>
              <th className="text-[9px]">QCD</th>
            </tr>
          </thead>
          <tbody>
            {groupedMeta.map(({ row, isFirstInGroup, span }) => (
              <tr key={row.id}>
                {isFirstInGroup && (
                  <td rowSpan={span} className="font-semibold text-center align-middle bg-white">
                    {row.category}
                  </td>
                )}
                <td className="bg-white">{row.riskPoint}</td>
                <td className="bg-white">{row.controlMethod}</td>
                <td className="text-center font-bold bg-white">
                  {!isBlankTemplate && row.riskLevel === 'HIGH' ? '✓' : ''}
                </td>
                <td className="text-center font-bold bg-white">
                  {!isBlankTemplate && row.riskLevel === 'LOW' ? '✓' : ''}
                </td>
                <td className="text-center font-bold bg-white">
                  {!isBlankTemplate && row.riskLevel === 'MEDIUM' ? '✓' : ''}
                </td>
                <td className="text-center font-bold bg-white">
                  {!isBlankTemplate && row.riskLevel === 'NA' ? '✓' : ''}
                </td>
                <td className="bg-white">{row.effectOnQCD}</td>
                <td className="bg-white">{row.actions}</td>
              </tr>
            ))}

            {/* Conclusion — pure white matching PDF Page 3 */}
            <tr>
              <td colSpan={9} className="h-12 bg-white">
                <span className="font-semibold underline">Conclusion</span>
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="align-middle py-2 bg-white">
                <div className="flex items-center gap-6 px-2">
                  <span>
                    <Box checked={!isBlankTemplate && f.conclusion === 'Acceptable'} /> Acceptable
                  </span>
                  <span>
                    <Box checked={!isBlankTemplate && f.conclusion === 'Not Acceptable'} /> Not Acceptable
                  </span>
                </div>
              </td>
              <td colSpan={5} className="align-middle py-2 bg-white">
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
                        >
                          {lvl}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </td>
            </tr>

            {/* CFT Members Signature — pure white matching PDF Page 3 (NO gray!) */}
            <tr className="h-24 bg-white">
              <td colSpan={9} className="bg-white py-2">
                <div className="grid grid-cols-12 gap-2 h-full">
                  <div className="col-span-4 font-semibold">CFT Members Signature :</div>
                  <div className="col-span-4 space-y-2">
                    {sigSlots.slice(0, 3).map((s) => (
                      <div key={s.slot}>
                        {s.slot}) {s.name}
                      </div>
                    ))}
                  </div>
                  <div className="col-span-4 space-y-2">
                    {sigSlots.slice(3, 6).map((s) => (
                      <div key={s.slot}>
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
      <div className="mt-1.5 text-[10px] font-bold">QF/07/MKT-14, Rev.No.02 dt 13.02.2019</div>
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
  const f = record.form4;
  return (
    <div className="official-paper-sheet official-page-landscape">
      <div className="official-form-frame">
        {/* PDF Page 4 Header: Pure white, SAKTHI AUTO left, TIMING PLAN center, AA/A New Product & B/C Process/Product Change right */}
        <OfficialHeader
          title="TIMING PLAN"
          shortBrand
          leftWidth="w-[15%]"
          rightWidth="w-[33%]"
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
        <table className="official-paper-table text-[9.5px]">
          <tbody>
            <tr>
              <td className="w-[27%] bg-white">
                <div>
                  <strong>Project Name:</strong> {f.projectName}
                </div>
                <div className="mt-1">
                  <strong>Customer:</strong> {f.customer}
                </div>
              </td>
              <td className="w-[24%] bg-white">
                <div>
                  <strong>Drg.No / Part No :</strong> {f.drawingPartNo}
                </div>
                <div className="mt-1">
                  <strong>Product Name:</strong> {f.productName}
                </div>
              </td>
              <td className="w-[24%] bg-white align-top">
                <strong>Prepared Date:</strong> {f.preparedDate}
              </td>
              <td className="w-[25%] bg-white">
                <div className="flex justify-between gap-2">
                  <span>
                    <strong>Last Rev Date :</strong> {f.lastRevDate}
                  </span>
                  <span>
                    <strong>Rev :</strong> {f.revision}
                  </span>
                </div>
                <div className="mt-1">
                  <strong>Page :</strong> {isBlankTemplate ? '    of' : '1 of 15'}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Timing Grid — pure white headers matching PDF Page 4 */}
        <table className="official-paper-table text-[9px]">
          <thead>
            <tr className="text-center bg-white">
              <th rowSpan={2} colSpan={4} className="w-[28%] align-middle">
                Activity (Major milestones)
              </th>
              {f.monthLabels.map((m, i) => (
                <th key={i} colSpan={4} className="text-left px-1">
                  Month : {m}
                </th>
              ))}
              <th rowSpan={2} className="w-[12%] align-middle">
                Remarks
              </th>
            </tr>
            <tr className="text-center bg-white">
              {f.monthLabels.map((_, mIdx) =>
                ['Ist', 'IInd', 'IIIrd', 'IVth'].map((w, wIdx) => (
                  <th key={`${mIdx}-${wIdx}`} className="w-3 px-[1px] text-[7.5px] font-semibold">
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
                <td colSpan={4} className="bg-white">
                  {lbl}
                </td>
                {wks.map((on, i) => (
                  <td
                    key={i}
                    className={!isBlankTemplate && on ? 'bg-black' : 'bg-white'}
                    style={
                      !isBlankTemplate && on
                        ? { backgroundColor: '#111111', boxShadow: 'inset 0 0 0 999px #111111' }
                        : undefined
                    }
                  />
                ))}
                <td className="bg-white">{rem}</td>
              </tr>
            ))}

            <tr className="text-center font-bold bg-white">
              <th rowSpan={2} className="w-[6%] align-middle">
                APQP Phases
              </th>
              <th rowSpan={2} className="w-[15%] align-middle">
                Activity
              </th>
              <th rowSpan={2} colSpan={2} className="w-[7%] align-middle">
                Applica
                <br />
                bility
              </th>
              {f.monthLabels.map((m, i) => (
                <th key={`m2-${i}`} colSpan={4} className="text-left px-1">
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
                  <th key={`w2-${mIdx}-${wIdx}`} className="w-3 px-[1px] text-[7.5px]">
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
                  <td rowSpan={2} className="align-middle bg-white">
                    {act.activity} {act.isCritical ? '***' : ''}
                  </td>
                  <td rowSpan={2} className="text-center text-[8px] px-1 align-middle bg-white">
                    {act.applicability}
                  </td>
                  <td className="text-center font-bold px-1 w-4 bg-white">P</td>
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
                  <td rowSpan={2} className="bg-white">
                    {act.remarks}
                  </td>
                </tr>
                <tr>
                  <td className="text-center font-bold px-1 w-4 bg-white">A</td>
                  {act.actualWeeks.map((on, i) => (
                    <td
                      key={i}
                      className={!isBlankTemplate && on ? 'bg-black' : 'bg-white'}
                      style={
                        !isBlankTemplate && on
                          ? { backgroundColor: '#111111', boxShadow: 'inset 0 0 0 999px #111111' }
                          : undefined
                      }
                    />
                  ))}
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {/* Footer — pure white matching PDF Page 4 */}
        <table className="official-paper-table text-[9.5px]">
          <tbody>
            <tr>
              <td colSpan={4} className="text-center font-bold bg-white">
                REVIEWED BY
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-6">
                    <span>
                      Initial Plan <Box checked={!isBlankTemplate && f.reviewMode.includes('Initial Plan')} />
                    </span>
                    <span>
                      Actual status <Box checked={!isBlankTemplate && f.reviewMode.includes('Actual Status')} />
                    </span>
                    <span>
                      Plan for the remaining activities{' '}
                      <Box checked={!isBlankTemplate && f.reviewMode.includes('Plan for Remaining')} />
                    </span>
                  </div>
                  <span className="text-[8.5px]">
                    <strong>*** =</strong> Critical process, it will affect the customer milestone
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td rowSpan={2} className="w-[34%] bg-white align-top">
                <div className="flex gap-3">
                  <strong className="shrink-0">CFT Members</strong>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 flex-1">
                    <div>
                      {[0, 1, 2].map((i) => (
                        <div key={i}>
                          {i + 1}. {f.cftMembers[i] || ''}
                        </div>
                      ))}
                    </div>
                    <div>
                      {[3, 4, 5].map((i) => (
                        <div key={i}>
                          {i + 1}. {f.cftMembers[i] || ''}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </td>
              <td colSpan={3} className="h-10 bg-white align-top">
                <strong>Remarks:</strong> {f.remarks}
              </td>
            </tr>
            <tr>
              <td className="w-[34%] bg-white align-bottom">
                <div className="flex items-center justify-between font-bold">
                  <span>Go for next Phase</span>
                  <span>
                    <Box checked={!isBlankTemplate && f.goForNextPhase === 'Yes'} /> Yes &nbsp;&nbsp;
                    <Box checked={!isBlankTemplate && f.goForNextPhase === 'No'} /> No
                  </span>
                </div>
              </td>
              <td className="w-[16%] text-center bg-white align-bottom">
                <div className="text-[9px] min-h-[14px]">{f.cftLeaderSign}</div>
                <div className="font-semibold">CFT Leader</div>
              </td>
              <td className="w-[16%] text-center bg-white align-bottom">
                <div className="text-[9px] min-h-[14px]">{f.plantHeadSign}</div>
                <div className="font-semibold">Plant Head</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] font-bold">
        <span>QF/07/MKT-08, Rev.No: 05 dt. 01.12.2024</span>
        <span>Page 1 of 15</span>
      </div>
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
  const displayedItems = isBlankTemplate
    ? [...f.items].sort((a, b) => a.page - b.page)
    : [...f.items].filter((i) => i.isAffected === 'Yes').sort((a, b) => a.page - b.page);

  const stageShortLabel: Record<1 | 2 | 3 | 4, string> = {
    1: 'Stage 01',
    2: 'Stage 02',
    3: 'Stage 03',
    4: 'Stage 04',
  };

  return (
    <div className="official-paper-sheet official-page-landscape">
      <div className="official-form-frame">
        {/* PDF Pages 5-8 Header: Pure white, Logo + SAKTHI AUTO COMPONENT LIMITED left, centered title */}
        <OfficialHeader
          title="CHECKLIST FOR MANAGING AND TRACKING CHANGE"
          leftWidth="w-[24%]"
        />

        <table className="official-paper-table">
          <tbody>
            <tr>
              <td className="w-1/2 bg-white">
                <strong>PRODUCT CODE :-</strong> {f.productCode}
              </td>
              <td className="w-1/2 bg-white">
                <strong>CUSTOMER NAME :-</strong> {f.customerName}
              </td>
            </tr>
            <tr>
              <td className="bg-white">
                <strong>PRODUCT DESCRIPTION :-</strong> {f.productDescription}
              </td>
              <td className="bg-white">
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

        <table className="official-paper-table text-[10px]">
          <thead>
            <tr className="text-center bg-white">
              <th rowSpan={2} className="w-[8%] align-middle">
                Stage
              </th>
              <th rowSpan={2} className="w-[24%] align-middle">
                Impact of Change to be considered on
              </th>
              <th rowSpan={2} className="w-[20%] align-middle">
                Action Comments
              </th>
              <th rowSpan={2} className="w-[12%] align-middle">
                Responsibility
              </th>
              <th colSpan={2} className="w-[14%]">
                Date
              </th>
              <th colSpan={2} className="w-[12%]">
                Documents Changed
              </th>
              <th rowSpan={2} className="w-[10%] align-middle">
                Remarks
              </th>
            </tr>
            <tr className="text-center bg-white">
              <th>Reqd.</th>
              <th>Actual</th>
              <th>Doc. No.</th>
              <th>Cur. Rev.</th>
            </tr>
          </thead>
          <tbody>
            {displayedItems.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-4 italic bg-white">
                  No affected changes added across Stages 1 to 4.
                </td>
              </tr>
            ) : (
              displayedItems.map((item) => (
                <tr key={item.id}>
                  <td className="text-center font-mono font-bold text-[9px] bg-white">
                    {stageShortLabel[item.page] || `Stage 0${item.page}`}
                  </td>
                  <td className="bg-white">{item.impactArea}</td>
                  <td className="bg-white">{item.actionComments}</td>
                  <td className="bg-white">{item.responsibility}</td>
                  <td className="font-mono text-[9px] bg-white">{item.reqdDate}</td>
                  <td className="font-mono text-[9px] bg-white">{item.actualDate}</td>
                  <td className="font-mono text-[9px] bg-white">{item.docNo}</td>
                  <td className="font-mono text-[9px] bg-white">{item.curRev}</td>
                  <td className="bg-white">{item.remarks}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Page 8 Footer Block — pure white matching PDF Page 8 */}
        <table className="official-paper-table text-[10px]">
          <tbody>
            <tr>
              <td colSpan={4} className="bg-white">
                <strong>
                  Actual date of implementation of change (By CFT &amp; Planning):
                </strong>{' '}
                {f.actualImplementationDate}
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="h-12 bg-white">
                <strong>
                  Actions taken / Proposed on the Stock produce prior to modification (By CFT &amp;
                  Planning):
                </strong>{' '}
                {f.actionsOnStockProduced}
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="h-12 bg-white">
                <strong>
                  Actions taken / Proposed on toolings of prior to modification (By CFT &amp;
                  Planning):
                </strong>{' '}
                {f.actionsOnToolings}
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="h-12 bg-white">
                <strong>Any other Remarks :</strong> {f.otherRemarks}
              </td>
            </tr>
            <tr className="bg-white">
              <td colSpan={4} className="bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Informed to</strong> &nbsp;&nbsp;
                    Customer <Box checked={!isBlankTemplate && f.informedTo.customer} /> &nbsp;&nbsp;
                    Marketing <Box checked={!isBlankTemplate && f.informedTo.marketing} /> &nbsp;&nbsp;
                    Planning <Box checked={!isBlankTemplate && f.informedTo.planning} /> &nbsp;&nbsp;
                    Production <Box checked={!isBlankTemplate && f.informedTo.production} /> &nbsp;&nbsp;
                    QA <Box checked={!isBlankTemplate && f.informedTo.qa} /> &nbsp;&nbsp;
                    QC <Box checked={!isBlankTemplate && f.informedTo.qc} />
                  </span>
                  <span className="text-[9px] font-bold">CFT &amp; PLANNING</span>
                </div>
              </td>
            </tr>
            <tr className="bg-white">
              <td className="w-[25%] font-bold bg-white">
                <div>PREPARED AND SIGNED BY</div>
                <div className="mt-1">CFT CORE TEAM :</div>
                <div className="mt-1">ON ( DATE ) : {isBlankTemplate ? '' : f.actualImplementationDate}</div>
              </td>
              {f.signOffs.map((s, idx) => (
                <td key={idx} className="w-[25%] bg-white">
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
      </div>

      <div className="mt-1.5 flex items-start justify-between text-[10px] font-bold">
        <div className="inline-block text-center leading-tight">
          <div className="border-b border-black pb-0.5">QF / 07 / MRO - 03</div>
          <div className="pt-0.5">01.12.2003</div>
        </div>
        <span>
          {isBlankTemplate
            ? 'Page No :- 01 of 04'
            : `Affected Changes Included: ${displayedItems.length}`}
        </span>
      </div>
    </div>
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

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 9 Header: Pure white, Logo left, PTR INITIATION FORM center, Date & Page No. right */}
        <OfficialHeader
          title="PTR INITIATION FORM"
          leftWidth="w-[29%]"
          rightWidth="w-[25%]"
          rightBlock={
            <div className="space-y-1.5">
              <div>
                <strong>Date :</strong> {f.date}
              </div>
              <div>
                <strong>Page No.</strong> &nbsp;&nbsp;: 1 of 1
              </div>
            </div>
          }
        />

        <table className="official-paper-table">
          <tbody>
            <tr>
              <td className="w-[34%] bg-white">
                <strong>FROM :</strong> {f.from}
              </td>
              <td className="w-[38%] bg-white">
                <strong>DEPARTMENT :</strong> {f.department}
              </td>
              <td className="w-[28%] bg-white">
                <strong>TO :</strong> {f.to || 'CFT'}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold bg-white">
                DETAILS OF REQUEST
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Customer</td>
              <td colSpan={2} className="bg-white">
                : {f.customer}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Part Name / number</td>
              <td className="bg-white">: {f.partNameNumber}</td>
              <td className="bg-white">
                <strong>Rev. Number</strong> : {f.revNumber}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Reason</td>
              <td colSpan={2} className="bg-white">
                : {f.reason}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Date</td>
              <td className="bg-white">: {f.requestDate}</td>
              <td className="bg-white">
                <strong>Signature</strong> : {f.requestSignature}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold bg-white">
                FOR USE OF CFT
              </td>
            </tr>
          </tbody>
        </table>

        {/* PTR 1 / 2 / 3 Table — pure white matching PDF Page 9 */}
        <table className="official-paper-table">
          <thead>
            <tr className="text-center bg-white">
              <th className="w-[7%]">S.No</th>
              <th className="w-[45%]">Description</th>
              <th className="w-[16%]">PTR 1</th>
              <th className="w-[16%]">PTR 2</th>
              <th className="w-[16%]">PTR 3</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="text-center bg-white">1</td>
              <td className="bg-white">If required</td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes' : f.ptr1.required}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr2.required}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr3.required}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white">2</td>
              <td className="bg-white">Date of Production run (If required)</td>
              <td className="text-center bg-white">{f.ptr1.productionRunDate}</td>
              <td className="text-center bg-white">{f.ptr2.productionRunDate}</td>
              <td className="text-center bg-white">{f.ptr3.productionRunDate}</td>
            </tr>
            <tr>
              <td className="text-center bg-white">3</td>
              <td className="bg-white">Quantity Produced / unless otherwise customer specified qty</td>
              <td className="text-center bg-white">
                {isBlankTemplate ? '5 Nos /' : f.ptr1.quantityProduced}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? '25 Nos /' : f.ptr2.quantityProduced}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? '50 Nos /' : f.ptr3.quantityProduced}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white">4</td>
              <td className="bg-white">Meet the drawing requirement / customer specific requirement</td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr1.meetsDrawingReq}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr2.meetsDrawingReq}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr3.meetsDrawingReq}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white">5</td>
              <td className="bg-white">Sample submission required to Customer</td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr1.sampleSubmissionReq}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr2.sampleSubmissionReq}
              </td>
              <td className="text-center bg-white">
                {isBlankTemplate ? 'Yes / No' : f.ptr3.sampleSubmissionReq}
              </td>
            </tr>
            <tr>
              <td className="text-center bg-white">6</td>
              <td className="bg-white">If required, sample submitted Date</td>
              <td className="text-center bg-white">{f.ptr1.sampleSubmittedDate}</td>
              <td className="text-center bg-white">{f.ptr2.sampleSubmittedDate}</td>
              <td className="text-center bg-white">{f.ptr3.sampleSubmittedDate}</td>
            </tr>
            <tr>
              <td className="text-center bg-white">7</td>
              <td className="bg-white">Status of the samples submitted</td>
              <td className="text-center font-semibold bg-white">
                {isBlankTemplate ? 'OK / Not OK' : f.ptr1.sampleStatus}
              </td>
              <td className="text-center font-semibold bg-white">
                {isBlankTemplate ? 'OK / Not OK' : f.ptr2.sampleStatus}
              </td>
              <td className="text-center font-semibold bg-white">
                {isBlankTemplate ? 'OK / Not OK' : f.ptr3.sampleStatus}
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="h-9 bg-white">
                <span className="font-semibold underline">
                  Comments (If any) / Action plan (if PTR1 not met the Drawing requirement and
                  other customer specific requirement):
                </span>{' '}
                {f.ptr1.actionPlanComments}
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="h-9 bg-white">
                <span className="font-semibold underline">
                  Comments (If any) / Action plan (if PTR2 not met the Drawing requirement and
                  other customer specific requirement):
                </span>{' '}
                {f.ptr2.actionPlanComments}
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="h-9 bg-white">
                <span className="font-semibold underline">
                  Comments (If any) / Action plan (if PTR3 not met the Drawing requirement and
                  other customer specific requirement):
                </span>{' '}
                {f.ptr3.actionPlanComments}
              </td>
            </tr>
          </tbody>
        </table>

        <table className="official-paper-table">
          <thead>
            <tr className="text-center bg-white">
              <th colSpan={2} className="w-[52%]">
                Approved By Core Team
              </th>
              <th className="w-[16%]">PTR 1</th>
              <th className="w-[16%]">PTR 2</th>
              <th className="w-[16%]">PTR 3</th>
            </tr>
          </thead>
          <tbody>
            {coreTeamRows.map((row) => (
              <React.Fragment key={row.department}>
                <tr>
                  <td rowSpan={2} className="font-semibold w-[26%] text-center align-middle bg-white">
                    {row.department}
                  </td>
                  <td className="w-[26%] bg-white">Comments / Status</td>
                  <td className="text-center bg-white">
                    {isBlankTemplate
                      ? 'OK / Not OK'
                      : `${row.ptr1Status}${row.ptr1Comment ? ` — ${row.ptr1Comment}` : ''}`}
                  </td>
                  <td className="text-center bg-white">
                    {isBlankTemplate
                      ? 'OK / Not OK'
                      : `${row.ptr2Status}${row.ptr2Comment ? ` — ${row.ptr2Comment}` : ''}`}
                  </td>
                  <td className="text-center bg-white">
                    {isBlankTemplate
                      ? 'OK / Not OK'
                      : `${row.ptr3Status}${row.ptr3Comment ? ` — ${row.ptr3Comment}` : ''}`}
                  </td>
                </tr>
                <tr>
                  <td className="bg-white">Signature</td>
                  <td className="text-center bg-white">{row.ptr1Sign}</td>
                  <td className="text-center bg-white">{row.ptr2Sign}</td>
                  <td className="text-center bg-white">{row.ptr3Sign}</td>
                </tr>
              </React.Fragment>
            ))}
            <tr>
              <td colSpan={5} className="h-12 bg-white">
                <span className="font-bold underline">CFT Comments:</span> {f.cftComments}
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="bg-white py-2">
                <div className="grid grid-cols-3 gap-3 font-bold text-[10px]">
                  <div>Break point date : {f.breakPointDate}</div>
                  <div>Invoice Details : {f.invoiceDetails}</div>
                  <div>Identification on Part/Box/Trolley : {f.identificationOnPartBoxTrolley}</div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-1.5 inline-block text-center text-[10px] font-bold leading-tight">
        <div className="border-b border-black pb-0.5">QF /07/ MRO - 16</div>
        <div className="pt-0.5">14.08.2017</div>
      </div>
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

  return (
    <div className="official-paper-sheet official-page-portrait">
      <div className="official-form-frame">
        {/* PDF Page 10 Header: Pure white, Logo left, 2-line title center, Date / Page No. right */}
        <OfficialHeader
          title={
            <>
              PPAP INITIATION FORM
              <br />
              CUM PRODUCTION REPORT
            </>
          }
          leftWidth="w-[29%]"
          rightWidth="w-[25%]"
          rightBlock={
            <div className="space-y-1.5">
              <div>
                <strong>Date :</strong> {f.date}
              </div>
              <div>
                <strong>Page No.</strong> &nbsp;&nbsp;: 1 of 1
              </div>
            </div>
          }
        />

        <table className="official-paper-table">
          <tbody>
            <tr>
              <td colSpan={2} className="w-[70%] bg-white">
                <div>
                  <strong>FROM :</strong> {f.from}
                </div>
                <div className="mt-1.5">
                  <strong>DEPARTMENT :</strong> {f.department}
                </div>
              </td>
              <td className="w-[30%] align-middle bg-white">
                <strong>TO :</strong> {f.to || 'CFT'}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold py-1.5 bg-white">
                DETAILS OF REQUEST
              </td>
            </tr>
            <tr>
              <td className="w-[24%] font-semibold bg-white">Customer</td>
              <td colSpan={2} className="bg-white">
                {f.customer}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Part Name / number</td>
              <td colSpan={2} className="bg-white">
                {f.partNameNumber}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Rev. Number</td>
              <td colSpan={2} className="bg-white">
                {f.revNumber}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Reason</td>
              <td colSpan={2} className="bg-white">
                {f.reason}
              </td>
            </tr>
            <tr>
              <td className="font-semibold bg-white">Date</td>
              <td className="w-[40%] bg-white">{f.requestDate}</td>
              <td className="w-[36%] bg-white">
                <strong>Signature :</strong> {f.requestSignature}
              </td>
            </tr>
            <tr>
              <td colSpan={3} className="text-center font-bold py-1.5 bg-white">
                FOR USE OF CFT
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                1) &nbsp;Date of first production run :
              </td>
              <td className="bg-white">{f.firstProductionRunDate}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                2) &nbsp;Quantity Produced (as per customer requirement or 300 Nos or 1 Day Production qty) :
              </td>
              <td className="bg-white">{f.quantityProduced}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                3) &nbsp;Cycle time / Production Rate :
              </td>
              <td className="bg-white">{f.cycleTimeProductionRate}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                4) &nbsp;Process Flow Diagram Number : {f.pfdNumber}
              </td>
              <td className="bg-white">
                <div className="flex justify-between gap-2">
                  <span>Rev No : {f.pfdRevNo}</span>
                  <span>Date : {f.pfdDate}</span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                5) &nbsp;Control Plan Number : {f.controlPlanNumber}
              </td>
              <td className="bg-white">
                <div className="flex justify-between gap-2">
                  <span>Rev No : {f.controlPlanRevNo}</span>
                  <span>Date : {f.controlPlanDate}</span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                6) &nbsp;Any Deviations to process flow routing :
              </td>
              <td className="bg-white">
                <div className="flex items-center gap-6">
                  <span>
                    <Box checked={!isBlankTemplate && f.deviationsToProcessFlow === 'Yes'} /> Yes
                  </span>
                  <span>
                    <Box checked={!isBlankTemplate && f.deviationsToProcessFlow === 'No'} /> No
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                7) &nbsp;If yes - Nature of Deviation :
              </td>
              <td className="bg-white">{f.processFlowDeviationNature}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                8) &nbsp;Any Deviations to Control Plan :
              </td>
              <td className="bg-white">
                <div className="flex items-center gap-6">
                  <span>
                    <Box checked={!isBlankTemplate && f.deviationsToControlPlan === 'Yes'} /> Yes
                  </span>
                  <span>
                    <Box checked={!isBlankTemplate && f.deviationsToControlPlan === 'No'} /> No
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                9) &nbsp;If yes - Nature of Deviation :
              </td>
              <td className="bg-white">{f.controlPlanDeviationNature}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                10) PSW internal approval on :
              </td>
              <td className="bg-white">{f.pswInternalApprovalDate}</td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                11) Submission Required :
              </td>
              <td className="bg-white">
                <div className="flex items-center gap-6">
                  <span>
                    <Box checked={!isBlankTemplate && f.submissionRequired === 'Yes'} /> Yes
                  </span>
                  <span>
                    <Box checked={!isBlankTemplate && f.submissionRequired === 'No'} /> No
                  </span>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="bg-white">
                12) If required, status of submission :
              </td>
              <td className="bg-white">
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
              <td colSpan={2} className="bg-white">
                13) Product Dispatch Authorisation By :
              </td>
              <td className="bg-white">{f.productDispatchAuthBy}</td>
            </tr>
          </tbody>
        </table>

        {/* Approved By Core Team — PURE WHITE 4-column box matching PDF Page 10 (NO gray!) */}
        <table className="official-paper-table">
          <tbody>
            <tr className="h-24 bg-white">
              <td className="w-[19%] font-semibold align-middle bg-white">
                Approved By
                <br />
                Core Team
              </td>
              {signOffCols.map((s, idx) => (
                <td key={idx} className="w-[27%] bg-white align-top">
                  <div className="py-0.5">Sign : {s.sign}</div>
                  <div className="py-1.5">Name : {s.name}</div>
                  <div className="py-0.5">Date : {s.date}</div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-1.5 inline-block text-center text-[10px] font-bold leading-tight">
        <div className="border-b border-black pb-0.5">QF /07/ MRO - 05</div>
        <div className="pt-0.5">20.08.2016</div>
      </div>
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
    <div className="space-y-10 print:space-y-0">
      <div className="print-page-break">
        <PrintForm1PCRF record={record} isBlankTemplate={isBlankTemplate} />
      </div>
      <div className="print-page-break">
        <PrintForm5Checklist record={record} isBlankTemplate={isBlankTemplate} />
      </div>
      <div className="print-page-break">
        <PrintForm2Feasibility record={record} isBlankTemplate={isBlankTemplate} />
      </div>
      <div className="print-page-break">
        <PrintForm3RiskAnalysis record={record} isBlankTemplate={isBlankTemplate} />
      </div>
      <div className="print-page-break">
        <PrintForm4TimingPlan record={record} isBlankTemplate={isBlankTemplate} />
      </div>
      <div className="print-page-break">
        <PrintForm6PTR record={record} isBlankTemplate={isBlankTemplate} />
      </div>
      <div className="print-page-break">
        <PrintForm7PPAP record={record} isBlankTemplate={isBlankTemplate} />
      </div>
    </div>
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
}
