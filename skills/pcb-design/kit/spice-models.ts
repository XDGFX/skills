// SPICE models for <chip spiceModel>, shared by more than one board's checks. Each says where its
// figures come from. A board's own models stay in its checks/models.ts.

/** Infineon's IPP052N06L3 G, level 0 (the one Infineon mark standard-SPICE compatible), from
 * OptiMOS3-60V_Spice.lib in https://www.infineon.com/content/dam/infineon/row/public/documents/24/50/infineon-optimos-powermosfet-pspice-60v-n-channel-simulationmodels-en.zip,
 * version 091222. It carries the gate capacitances, body diode and 72 V breakdown. */
export const IPP052N06L3 = `.SUBCKT IPP052N06L3_L0 drain gate source
Lg gate g1 4n
Ld drain d1 2.5n
Ls source s1 2n
Rs s1 s2 953u
Rg g1 g2 1.2
M1 d2 g2 s2 s2 DMOS L=1u W=1u
.MODEL DMOS NMOS (KP=218.6 VTO=2.5 THETA=0 VMAX=1.5e5 ETA=0.002 LEVEL=3)
Rd d1 d2 2.58m TC=7m
Dbd s2 d2 Dbt
.MODEL Dbt D(BV=72 M=0.3 CJO=3.52n VJ=0.9V)
Dbody s2 21 DBODY
.MODEL DBODY D(IS=9.9p N=1.06 RS=0.09u EG=1.12 TT=30n)
Rdiode d1 21 0.51m TC=9m
.MODEL sw NMOS(VTO=0 KP=10 LEVEL=1)
Maux g2 c a a sw
Maux2 b d g2 g2 sw
Eaux c a d2 g2 1
Eaux2 d g2 d2 g2 -1
Cox b d2 2.04n
.MODEL DGD D(M=2.5 CJO=2.04n VJ=0.7)
Rpar b d2 1Meg
Dgd a d2 DGD
Rpar2 d2 a 10Meg
Cgs g2 s2 6.23n
.ENDS IPP052N06L3_L0`

/**
 * onsemi's 2N3904 model, https://www.onsemi.com/download/models/lib/2N3904.LIB (MODPEX, August
 * 2001), wrapped as a three-pin part. `T` sets the part's own temperature, which the model's XTI,
 * EG and XTB carry into Vbe and the gain; `BF` scales the gain, for a part at the low end of the
 * datasheet's hFE.
 */
export const npn3904 = (name: string, temp: number, bf = 206.302) => `.subckt ${name} C B E
Q1 C B E Q2N3904_${name} temp=${temp}
.MODEL Q2N3904_${name} npn
+IS=1.26532e-10 BF=${bf} NF=1.5 VAF=1000
+IKF=0.0272221 ISE=2.30771e-09 NE=3.31052 BR=20.6302
+NR=2.89609 VAR=9.39809 IKR=0.272221 ISC=2.30771e-09
+NC=1.9876 RB=5.8376 IRB=50.3624 RBM=0.634251
+RE=0.0001 RC=2.65711 XTB=0.1 XTI=1
+EG=1.05 CJE=4.64214e-12 VJE=0.4 MJE=0.256227
+TF=4.19578e-10 XTF=0.906167 VTF=8.75418 ITF=0.0105823
+CJC=3.76961e-12 VJC=0.4 MJC=0.238109 XCJC=0.8
+FC=0.512134 CJS=0 VJS=0.75 MJS=0.5
+TR=6.82023e-08 PTF=0 KF=0 AF=1
.ends ${name}`
/**
 * A 2N3904 at the corners that move a switching transistor's threshold, for a board specified for
 * −10 to 85 °C. Cold with a third of the model's gain is the hardest to turn on: the highest Vbe
 * and the least gain (onsemi's datasheet allows hFE down to 40 at 0.1 mA). Hot is the easiest,
 * and leaks the most when off.
 */
export const NPN_COLD_WEAK = npn3904("Q3904_COLD_WEAK", -10, 206.302 / 3)
export const NPN_HOT = npn3904("Q3904_HOT", 85)
